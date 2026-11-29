import { Cause, Effect, Fiber, Option, Predicate, Runtime, pipe } from 'effect';
import { BrowserRuntime } from '@effect/platform-browser';
import { buildIdOrInjected } from '../buildToken.js';
import { provideBrowserScheduler } from './browserScheduler.js';
import { buildPortHandles, makeHostConnector, } from './hostConnector.js';
import { resolvePreservedModel } from './modelPreservationBridge.js';
import { runtimeInternals } from './runtime.js';
/** Starts a program Effect with explicit boot inputs for runtime tests.
 * @internal */
export const __startProgram = (program, preservedModel, bootMode, flags, buildId) => {
    const internals = runtimeInternals.get(program);
    if (Predicate.isUndefined(internals)) {
        return Effect.die(new Error('[foldkit] Runtime boot expects a program created by ' +
            'makeApplication or makeElement.'));
    }
    if (bootMode === 'Hydrate' && internals.kind !== 'Application') {
        return Effect.die(new Error('[foldkit] Runtime.hydrate expects a program created by ' +
            'makeApplication.'));
    }
    return internals.startWith(Option.none(), preservedModel, bootMode, flags, buildId);
};
/** Reports unhandled non-interrupt Causes using Effect's runtime policy.
 * @internal */
export const __reportUnhandledCause = (cause) => {
    if (Cause.hasInterruptsOnly(cause)) {
        return Effect.void;
    }
    return Runtime.getErrorReported(Cause.squash(cause))
        ? Effect.logError(cause)
        : Effect.void;
};
const withUnhandledCauseReporting = (effect) => Effect.tapCause(effect, __reportUnhandledCause);
const startProgram = (program, bootMode, flags, buildId) => {
    BrowserRuntime.runMain(withUnhandledCauseReporting(provideBrowserScheduler(Effect.flatMap(resolvePreservedModel(program.runtimeId), preservedModel => __startProgram(program, preservedModel, bootMode, flags, buildId)))), { disableErrorReporting: true });
};
export function run(program, options) {
    startProgram(program, 'Fresh', options?.flags);
}
/** Starts a Foldkit runtime by adopting a server-rendered DOM in place instead
 *  of building it fresh. Use this as the client entry for a page served by
 *  `renderToString`: the first render attaches to the stamped root, keeps the
 *  existing nodes, and reconstructs the Model from the Flags the server
 *  embedded. The handoff is strict: a missing server root, an empty or
 *  duplicated root stamp, more than one stamped root, a requested root outside
 *  the document body light DOM, a missing Flags payload, an undecodable
 *  payload, or a page from another deployment terminates startup. Every one of
 *  those contains the page first:
 *  the document's body is marked `inert` and a nondismissable modal shield is
 *  opened above existing top-layer content, so pointer and physical keyboard
 *  input do not activate same-document native links, forms, or controls.
 *  Containment leaves author-owned dialogs open without calling `close` or
 *  dispatching `cancel`.
 *  Nothing is moved, so no custom element reconnects and no frame reloads.
 *  This is not a script, event, or embedded-document sandbox: existing
 *  capture-phase handlers, browser-generated top-layer events, timers, and
 *  stale scripts can still run. Controls in embedded documents can still
 *  receive input if stale code focuses them. Stale code can also open newer
 *  top-layer UI. Use `run` in a separate client-only entry when the page should
 *  boot without server output.
 *
 * @experimental Server rendering and hydration are experimental while their
 * contracts settle. */
export const hydrate = (program, options) => {
    startProgram(program, 'Hydrate', undefined, buildIdOrInjected(options?.buildId));
};
export function embed(program, options) {
    const internals = runtimeInternals.get(program);
    if (Predicate.isUndefined(internals)) {
        throw new Error('[foldkit] embed expects a program created by makeApplication or makeElement.');
    }
    if (internals.isEmbedActive) {
        throw new Error('[foldkit] This program is already embedded. Dispose the existing ' +
            'handle first, or create a separate program: each program owns one ' +
            'container.');
    }
    internals.isEmbedActive = true;
    const connector = makeHostConnector();
    // NOTE: a dispose immediately followed by a fresh embed (React strict mode
    // runs effects exactly that way) must not start the new runtime while the
    // old one is still tearing down: the teardown finalizer is what puts the
    // container element back in the DOM. Awaiting the previous fiber's exit
    // sequences the two.
    const startEffect = pipe(Option.match(internals.maybeActiveFiber, {
        onNone: () => Effect.void,
        onSome: previousFiber => Effect.asVoid(Fiber.await(previousFiber)),
    }), Effect.andThen(resolvePreservedModel(program.runtimeId)), Effect.flatMap(preservedModel => internals.startWith(Option.some(connector), preservedModel, 'Fresh', options?.flags)));
    const fiber = Effect.runFork(withUnhandledCauseReporting(provideBrowserScheduler(startEffect)));
    internals.maybeActiveFiber = Option.some(fiber);
    let isHandleDisposed = false;
    const dispose = () => {
        if (isHandleDisposed) {
            return;
        }
        isHandleDisposed = true;
        connector.dispose();
        internals.isEmbedActive = false;
        Effect.runFork(Fiber.interrupt(fiber));
    };
    const disposeAsync = () => {
        dispose();
        return Effect.runPromise(Effect.asVoid(Fiber.await(fiber)));
    };
    const ports = buildPortHandles(program.ports, connector);
    return { ports, dispose, disposeAsync };
}
