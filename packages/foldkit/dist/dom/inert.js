import { Array, Effect, Number, Option, Predicate, Result, pipe } from 'effect';
import { afterCommit } from '../render/render.js';
const inertState = {
    originals: new Map(),
    counts: new Map(),
    cleanups: new Map(),
    requests: new Map(),
};
const markInert = (element) => {
    const count = inertState.counts.get(element) ?? 0;
    inertState.counts.set(element, Number.increment(count));
    if (count === 0) {
        inertState.originals.set(element, {
            ariaHidden: element.getAttribute('aria-hidden'),
            inert: element.inert,
        });
        element.setAttribute('aria-hidden', 'true');
        element.inert = true;
    }
    return () => markNotInert(element);
};
const markNotInert = (element) => {
    const count = inertState.counts.get(element) ?? 1;
    if (count === 1) {
        const original = inertState.originals.get(element);
        if (original) {
            if (Predicate.isNull(original.ariaHidden)) {
                element.removeAttribute('aria-hidden');
            }
            else {
                element.setAttribute('aria-hidden', original.ariaHidden);
            }
            element.inert = original.inert;
            inertState.originals.delete(element);
        }
        inertState.counts.delete(element);
    }
    else {
        inertState.counts.set(element, Number.decrement(count));
    }
};
const recordCurrentAttribute = (element, attributeName) => {
    const original = inertState.originals.get(element);
    if (original === undefined) {
        return;
    }
    if (attributeName === 'aria-hidden') {
        inertState.originals.set(element, {
            ...original,
            ariaHidden: element.getAttribute('aria-hidden'),
        });
    }
    else {
        inertState.originals.set(element, {
            ...original,
            inert: element.inert,
        });
    }
};
const resolveElements = (selectors) => Array.filterMap(selectors, selector => Result.liftPredicate(document.querySelector(selector), (element) => element instanceof HTMLElement, () => undefined));
const ancestorsUpToBody = (element) => Array.unfold(element.parentElement, current => Predicate.isNotNull(current)
    ? Option.some([
        current,
        current === document.body ? null : current.parentElement,
    ])
    : Option.none());
const inertableSiblings = (parent, allowedElements) => pipe(parent.children, Array.fromIterable, Array.filterMap(child => child instanceof HTMLElement &&
    !Array.some(allowedElements, allowed => child.contains(allowed))
    ? Result.succeed(child)
    : Result.failVoid));
const outsideCandidates = (allowedElements) => {
    const candidates = new Set();
    for (const allowedElement of allowedElements) {
        for (const ancestor of ancestorsUpToBody(allowedElement)) {
            for (const sibling of inertableSiblings(ancestor, allowedElements)) {
                candidates.add(sibling);
            }
        }
    }
    return candidates;
};
export const makeOutsideIsolation = () => {
    const cleanups = new Map();
    return {
        update: allowedElements => {
            const candidates = outsideCandidates(allowedElements);
            for (const [element, cleanup] of cleanups) {
                if (!candidates.has(element)) {
                    cleanup();
                    cleanups.delete(element);
                }
            }
            for (const element of candidates) {
                if (!cleanups.has(element)) {
                    cleanups.set(element, markInert(element));
                }
            }
        },
        recordAttributeMutation: (element, attributeName) => {
            if (cleanups.has(element)) {
                recordCurrentAttribute(element, attributeName);
            }
        },
        dispose: () => {
            for (const cleanup of cleanups.values()) {
                cleanup();
            }
            cleanups.clear();
        },
    };
};
export const isolateOutsideElements = (allowedElements) => {
    const isolation = makeOutsideIsolation();
    isolation.update(allowedElements);
    return isolation.dispose;
};
const releaseStoredCleanups = (id) => {
    const cleanupFunctions = inertState.cleanups.get(id);
    if (cleanupFunctions === undefined) {
        return;
    }
    inertState.cleanups.delete(id);
    Array.forEach(cleanupFunctions, cleanup => cleanup());
};
/**
 * Marks all DOM elements outside the given selectors as `inert` and
 * `aria-hidden="true"`. Walks each allowed element up to `document.body`,
 * marking siblings that don't contain an allowed element. Reference counting
 * allows nested calls with different ids.
 *
 * Reusing an id acquires the replacement isolation before releasing the
 * previous one, so shared elements keep `inert` and `aria-hidden` throughout.
 * One `restoreInert` releases that id's isolation. Calling it before the
 * pending render commits discards the request.
 *
 * @example
 * ```typescript
 * Dom.inertOthers('my-menu', ['#menu-button', '#menu-items'])
 * ```
 */
export const inertOthers = (id, allowedSelectors) => Effect.gen(function* () {
    const request = yield* Effect.sync(() => {
        const nextRequest = Symbol();
        inertState.requests.set(id, nextRequest);
        return nextRequest;
    });
    yield* afterCommit;
    if (inertState.requests.get(id) !== request) {
        return;
    }
    const allowedElements = resolveElements(allowedSelectors);
    const dispose = isolateOutsideElements(allowedElements);
    releaseStoredCleanups(id);
    inertState.cleanups.set(id, [dispose]);
});
/**
 * Restores all elements previously marked inert by `inertOthers` for the
 * given ID. Safe to call without a preceding `inertOthers`. Acts as a no-op
 * in that case.
 *
 * @example
 * ```typescript
 * Dom.restoreInert('my-menu')
 * ```
 */
export const restoreInert = (id) => Effect.sync(() => {
    inertState.requests.delete(id);
    releaseStoredCleanups(id);
});
