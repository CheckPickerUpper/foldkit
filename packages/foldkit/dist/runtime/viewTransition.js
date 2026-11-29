import { Match, Option, pipe } from 'effect';
/**
 * Attaches no-op rejection handlers to a transition's promises.
 *
 * The browser rejects `ready` whenever a transition is skipped, and skipping
 * is routine rather than exceptional: a second navigation lands mid-animation,
 * the document is hidden, or the runtime skips the transition itself while
 * tearing down. The runtime never awaits any of these promises, so without a
 * handler every skip surfaces as an unhandled rejection and lands in whatever
 * the application wired to `window.onunhandledrejection`, turning a purely
 * cosmetic animation into an error report.
 */
export const __silenceViewTransitionRejections = (handle) => {
    const ignore = () => { };
    handle.ready?.catch(ignore);
    handle.finished?.catch(ignore);
    handle.updateCallbackDone.catch(ignore);
};
/** Feature-detects `document.startViewTransition`, returning `Option.none()`
 *  where the API is unavailable so the runtime falls through to plain
 *  renders. Transition types are newer than the API itself, so when the
 *  running browser only supports the callback form the types are dropped and
 *  the transition still runs untyped. */
export const __resolveStartViewTransition = () => {
    if (typeof document.startViewTransition !== 'function') {
        return Option.none();
    }
    const isTypesSupported = typeof ViewTransition !== 'undefined' &&
        'types' in ViewTransition.prototype;
    return Option.some((update, maybeTypes) => pipe(maybeTypes, Option.filter(() => isTypesSupported), Option.match({
        onNone: () => document.startViewTransition(update),
        onSome: types => document.startViewTransition({ update, types: [...types] }),
    })));
};
/** Normalizes a `ViewTransitionDecision` into "skip" (`Option.none()`) or
 *  "transition, with these types" so the render path branches once. */
export const __decideViewTransition = (decide, context) => Match.value(decide(context)).pipe(Match.withReturnType(), Match.when(false, () => Option.none()), Match.when(true, () => Option.some({ maybeTypes: Option.none() })), Match.orElse(({ types }) => Option.some({ maybeTypes: Option.some(types) })));
