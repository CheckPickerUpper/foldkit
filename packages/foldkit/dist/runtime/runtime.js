import { Array, Cause, Duration, Effect, Exit, Option, Predicate, PubSub, Schema, pipe, } from 'effect';
import { DialogRuntime } from '../dom/dialogRuntime.js';
import { releaseDialogResources } from '../dom/dom.js';
import { __htmlBuilder as htmlBuilderFor, } from '../html/index.js';
import { RenderCommit, createCommitNotifier } from '../render/commit.js';
import { fromString as urlFromString } from '../url/index.js';
import { createAnimationFrameRuntime } from './animationFrame.js';
import { addNavigationEventListeners, } from './browserListeners.js';
import { deepFreeze } from './deepFreeze.js';
import { makeDevToolsIntegration } from './devToolsIntegration.js';
import { createDuplicateIdScanner } from './duplicateIdScanner.js';
import { makePortChannels, validatePorts, } from './hostConnector.js';
import { resolveHydrationHandoff, } from './hydrationHandoff.js';
import { forkManagedResourceFibers } from './managedResourceFibers.js';
import { makeMessageQueue } from './messageQueue.js';
import { PreservedModelEncodeFailed, discardPreservedModel, preserveModel, warnPreservedModelEncodeFailed, } from './modelPreservationBridge.js';
import { makePreserveScheduler } from './preserveScheduler.js';
import { makeRenderer } from './renderer.js';
import { makeResourceProvider } from './resourceProvider.js';
import { makeRuntimeStatus } from './runtimeStatus.js';
import { preserveScrollPosition, restorePreservedScrollPosition, } from './scrollPreservation.js';
import { __resolveSlowConfig, measureSlowPhase, reportSlowPhase, } from './slowPhase.js';
import { forkSubscriptionFibers } from './subscriptionFibers.js';
import { __resolveStartViewTransition, } from './viewTransition.js';
import { isVisible } from './visibility.js';
export const runtimeInternals = new WeakMap();
export const makeRuntime = ({ ports, kind, Model, Flags: FlagsCodec, configuredFlags, isFlagsRequired, init, update, view, manageDocument, subscriptions, container, hydration, routing: routingConfig, crash, slow, viewTransition, freezeModel, preserveScroll, resources, managedResources, devTools, }) => {
    const isSlowVisible = (show) => isVisible(show, !!import.meta.hot);
    const htmlBuilder = htmlBuilderFor();
    const maybeResolvedSlow = __resolveSlowConfig(slow, isSlowVisible);
    const maybeSlowView = Option.flatMap(maybeResolvedSlow, ({ view }) => view);
    const maybeSlowUpdate = Option.flatMap(maybeResolvedSlow, ({ update }) => update);
    const maybeSlowPatch = Option.flatMap(maybeResolvedSlow, ({ patch }) => patch);
    const maybeSlowSubscriptionDependencies = Option.flatMap(maybeResolvedSlow, ({ subscriptionDependencies }) => subscriptionDependencies);
    // NOTE: detection sits inside the flatMap so it runs only for applications
    // that configured the option. Resolved eagerly it would read
    // `document.startViewTransition` and call `window.matchMedia` during
    // `makeRuntime`, which otherwise touches no DOM global at construction.
    const maybeResolvedViewTransition = pipe(Option.fromNullishOr(viewTransition), Option.flatMap(decide => Option.map(__resolveStartViewTransition(), startViewTransition => ({
        decide,
        startViewTransition,
        reducedMotionQuery: window.matchMedia('(prefers-reduced-motion: reduce)'),
    }))));
    const isFreezeModelActive = freezeModel !== false && !!import.meta.hot;
    const isPreserveScrollActive = preserveScroll !== false && manageDocument && !!import.meta.hot;
    const duplicateIdScanner = import.meta.hot
        ? createDuplicateIdScanner()
        : undefined;
    const maybeFreezeModel = (model) => isFreezeModelActive ? deepFreeze(model) : model;
    if (Predicate.isNotUndefined(ports)) {
        validatePorts(ports);
    }
    const runtimeId = hydration !== undefined && hydration.runtimeId !== ''
        ? hydration.runtimeId
        : (container?.id ?? '');
    const startWith = (maybeConnector, preservedModel, bootMode = 'Fresh', bootFlags, buildId) => {
        // NOTE: one notifier per runtime, provided across the whole runtime
        // Effect so Commands, Subscriptions, and Mount-forked Effects all resolve
        // the same signal. A commit in one embedded application must never wake a
        // `Render.afterCommit` awaiting inside another.
        const commitNotifier = createCommitNotifier();
        const animationFrameRuntime = createAnimationFrameRuntime();
        const dialogIds = new Set();
        let maybeRuntimeStatus = Option.none();
        return Effect.scoped(Effect.gen(function* () {
            if (runtimeId === '') {
                return yield* Effect.die(new Error('[foldkit] Runtime container must have an `id` for Model preservation across reloads. ' +
                    'Set `container.id = "app"` (or any unique string) before passing it to makeApplication or makeElement. ' +
                    'On a server-rendered page the id comes from the `data-foldkit-app` root stamp instead.'));
            }
            // NOTE: every perpetual fiber (for example, Subscription streams
            // and ManagedResource lifecycles) and every Command fiber forks
            // into the runtime scope, so interrupting the runtime fiber (what
            // dispose does) interrupts them all and runs their finalizers. A
            // detached fork would outlive the runtime.
            const runtimeScope = yield* Effect.scope;
            const maybePortChannels = pipe(Option.fromNullishOr(ports), Option.map(portsConfig => makePortChannels(portsConfig, maybeConnector)));
            yield* Option.match(Option.all({
                connector: maybeConnector,
                portChannels: maybePortChannels,
            }), {
                onNone: () => Effect.void,
                onSome: ({ connector, portChannels }) => Effect.acquireRelease(Effect.sync(() => connector.bind(portChannels.deliverInbound)), () => Effect.sync(() => connector.unbind())),
            });
            const { managedResourceRefs, provideAllResources, provideResources } = yield* makeResourceProvider({
                resources,
                managedResources,
                runtimeScope,
                maybePortChannels,
            });
            const { maybeHydrationRoot, resolveFlags } = yield* resolveHydrationHandoff({
                bootMode,
                hydration,
                bootFlags,
                configuredFlags,
                isFlagsRequired,
                FlagsCodec,
                preservedModel,
                container,
                buildId,
                provideResources,
            });
            const ModelJsonCodec = Schema.toCodecJson(
            /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
            Model);
            const decodePreservedModel = Schema.decodeUnknownExit(ModelJsonCodec);
            const encodePreservedModel = Schema.encodeEffect(ModelJsonCodec);
            const encodeAndPreserveModel = (model, isReloadFlush) => encodePreservedModel(model).pipe(Effect.flatMap(encodedModel => Effect.sync(() => preserveModel(runtimeId, encodedModel, isReloadFlush))), Effect.catchTag('SchemaError', cause => Effect.sync(() => {
                discardPreservedModel(runtimeId);
                warnPreservedModelEncodeFailed(new PreservedModelEncodeFailed({
                    runtimeId,
                    isReloadFlush,
                    cause,
                }));
            })));
            const currentUrl = Option.fromNullishOr(routingConfig).pipe(Option.flatMap(() => urlFromString(window.location.href)));
            // NOTE: a restored Model skips `init`, so resolving Flags on that
            // path would build the `resources` Layer only to discard what it
            // produced. Gating the resolution on the restore decision is what
            // stops a reload from reconnecting whatever the Layer holds. It has
            // to stay ahead of the preserve-scheduler and preservation finalizers: a
            // Flags Effect that fails after those are registered tears down more
            // than it used to, and their release defects would bury its cause.
            const runInit = Effect.map(resolveFlags, flags => init(flags, Option.getOrUndefined(currentUrl)));
            const init_ = yield* preservedModel !== undefined
                ? Exit.match(decodePreservedModel(preservedModel), {
                    onFailure: () => runInit,
                    onSuccess: restoredModel => Effect.succeed({ model: restoredModel }),
                })
                : runInit;
            const initModelRaw = init_.model;
            const initCommands = init_.commands ?? [];
            // NOTE: keep `encodePreservedModel` off the dispatch hot path. It walks
            // the entire Model graph (O(modelSize) per call) and blocks input
            // on large Models. The scheduler defers encoding to a quiet window
            // and the `vite:beforeFullReload` flush covers the reload boundary.
            const PRESERVE_DEBOUNCE = Duration.millis(200);
            const preserveScheduler = yield* makePreserveScheduler({
                onDebounce: model => encodeAndPreserveModel(model, false),
                onFlush: model => encodeAndPreserveModel(model, true),
            }, PRESERVE_DEBOUNCE);
            const hot = import.meta.hot;
            if (hot) {
                yield* Effect.acquireRelease(Effect.sync(() => {
                    // NOTE: Effect.runSync requires `flush` to have no async
                    // suspensions. The scheduler is built to satisfy that: flush
                    // clears pending atomically and runs `onFlush` without
                    // interrupting the in-flight timer fiber, which keeps the
                    // whole effect synchronous. If a future change adds an async
                    // step (interrupt-await, sleep, fork) on this path, Vite may
                    // race ahead to location.reload() before the encoded model
                    // reaches the plugin.
                    const handler = () => {
                        Effect.runSync(preserveScheduler.flush);
                    };
                    hot.on('vite:beforeFullReload', handler);
                    return handler;
                }), handler => Effect.sync(() => hot.off('vite:beforeFullReload', handler)));
                yield* Effect.addFinalizer(() => preserveScheduler.cancel);
            }
            if (hot && isPreserveScrollActive) {
                yield* Effect.acquireRelease(Effect.sync(() => {
                    const handler = () => preserveScrollPosition(runtimeId);
                    hot.on('vite:beforeFullReload', handler);
                    return handler;
                }), handler => Effect.sync(() => hot.off('vite:beforeFullReload', handler)));
            }
            const schedulePreserveModel = (model) => hot ? preserveScheduler.schedule(model) : Effect.void;
            const status = makeRuntimeStatus();
            maybeRuntimeStatus = Option.some(status);
            // NOTE: `processMessagePlain` and `crashWith` are defined further
            // down, so they are wrapped here instead of passed by reference. The
            // queue has to exist before the navigation listeners attach below,
            // and reading a `const` before its line has run throws. The type
            // annotation is needed too: the `crashWith` wrapper calls the
            // renderer's, and the renderer takes this queue, so without it
            // TypeScript cannot infer either one.
            const messageQueue = yield* makeMessageQueue({
                status,
                processMessage: message => processMessagePlain(message),
                crashWith: (cause, maybeMessage) => crashWith(cause, maybeMessage),
            });
            const { enqueueMessage, enqueueMessageEffect, completeBoot } = messageQueue;
            const initModel = maybeFreezeModel(initModelRaw);
            const modelPubSub = yield* PubSub.unbounded();
            const devToolsIntegration = yield* makeDevToolsIntegration({
                devTools,
                update,
                maybeFreezeModel,
                enqueueMessageEffect,
            });
            const { isRecordingCommands, installDevToolsStore, recordInit, recordMessage, recordCommandResult, } = devToolsIntegration;
            let nextCommandId = 0;
            const assignCommandIds = (commands) => Array.map(commands, command => ({
                id: nextCommandId++,
                command,
            }));
            if (import.meta.hot) {
                yield* Effect.addFinalizer(() => Effect.sync(() => duplicateIdScanner?.cancel()));
            }
            if (routingConfig) {
                yield* Effect.acquireRelease(Effect.sync(() => addNavigationEventListeners(enqueueMessage, routingConfig)), removeNavigationEventListeners => Effect.sync(() => removeNavigationEventListeners()));
            }
            // NOTE: the Model is plain closure state. `processMessagePlain`
            // reads and writes it directly, and the render side (the frame, and
            // `crashWith` inside its `Effect.sync`) reads it synchronously
            // through `readLiveModel`, so no Ref is needed.
            let liveModel = initModel;
            // NOTE: the runtime context for OnMount forking and Command forking
            // is captured once here; it is constant for the lifetime of the
            // runtime.
            const runtimeContext = yield* Effect.context();
            const releaseDialogs = Effect.suspend(() => Effect.forEach(pipe(dialogIds, Array.fromIterable, Array.reverse), id => releaseDialogResources(id).pipe(Effect.catchCause(cause => Effect.sync(() => {
                console.error('[foldkit] Releasing dialog resources failed:', id, Cause.squash(cause));
            }))), { discard: true }));
            const { crashWith, render, setLastDirtyMessage, scheduleRenderFrame, cancelScheduledFrame, skipPendingViewTransition, devToolsRenderBridge, } = yield* makeRenderer({
                status,
                container,
                view,
                htmlBuilder,
                manageDocument,
                crash,
                buildId,
                initModel,
                maybeHydrationRoot,
                maybeSlowView,
                maybeSlowPatch,
                duplicateIdScanner,
                maybeResolvedViewTransition,
                commitNotifier,
                runtimeContext,
                readLiveModel: () => liveModel,
                readAnimationFrame: animationFrameRuntime.currentFrame,
                messageQueue,
                devToolsIntegration,
                releaseDialogs,
            });
            yield* Effect.addFinalizer(() => releaseDialogs);
            // NOTE: the fork is deferred one microtask so a Command's Effect
            // never begins on the dispatching stack. Commands are facts from
            // outside the update loop; their results always arrive
            // asynchronously, exactly as under the old queue. The fork runs
            // through `Effect.runForkWith` (which starts its fiber
            // synchronously, so the child is registered in `runtimeScope`
            // before this callback returns), not `Effect.runSyncWith`:
            // `runSyncWith` injects a temporary synchronous scheduler into the
            // fiber context, the child would inherit it, and every later yield
            // in the Command (for example, an op-budget suspension, or a
            // Stream step) would reschedule through clamped `setTimeout`
            // instead of the browser microtask scheduler carried by
            // `runtimeContext`.
            const forkCommand = (command, message, id) => {
                queueMicrotask(() => {
                    // NOTE: `isCrashed` as well as `isRuntimeDisposed`. A crash is
                    // terminal but does not dispose the runtime, and a Command forked
                    // by a Message processed just before the crashing Message sits in
                    // this microtask when the crash view paints. Without the crash
                    // check its effect would run behind the crash view, contradicting
                    // the crash-terminality contract. `crashWith` sets `isCrashed`
                    // synchronously, so it is already set by the time this runs.
                    if (status.isRuntimeDisposed || status.isCrashed) {
                        return;
                    }
                    const providedCommand = command.effect.pipe(Effect.withSpan(command.name, {
                        attributes: command.args ?? {},
                    }), provideAllResources);
                    const recordedCommand = id !== undefined
                        ? providedCommand.pipe(Effect.tap(result => Effect.sync(() => recordCommandResult(id, result))))
                        : providedCommand;
                    Effect.runForkWith(runtimeContext)(Effect.forkIn(runtimeScope)(recordedCommand.pipe(Effect.flatMap(enqueueMessageEffect), Effect.catchCause(cause => crashWith(cause, message)))));
                });
            };
            const processMessagePlain = (message) => {
                const currentModel = liveModel;
                const [messageUpdate, maybeUpdateDuration] = measureSlowPhase(maybeSlowUpdate, () => update(currentModel, message));
                const nextModelRaw = messageUpdate.model;
                const commands = messageUpdate.commands ?? [];
                const nextModel = maybeFreezeModel(nextModelRaw);
                reportSlowPhase(maybeSlowUpdate, maybeUpdateDuration, (durationMs, thresholdMs) => ({
                    _tag: 'Update',
                    previousModel: currentModel,
                    nextModel,
                    message,
                    durationMs,
                    thresholdMs,
                }));
                if (currentModel !== nextModel) {
                    liveModel = nextModel;
                    setLastDirtyMessage(message);
                    PubSub.publishUnsafe(modelPubSub, nextModel);
                    if (import.meta.hot) {
                        Effect.runSync(schedulePreserveModel(nextModel));
                    }
                    scheduleRenderFrame();
                }
                if (isRecordingCommands) {
                    const commandInvocations = assignCommandIds(commands);
                    for (const { command, id } of commandInvocations) {
                        forkCommand(
                        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
                        command, Option.some(message), id);
                    }
                    recordMessage(message, currentModel, nextModel, commandInvocations);
                }
                else {
                    for (const command of commands) {
                        forkCommand(
                        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
                        command, Option.some(message));
                    }
                }
            };
            yield* installDevToolsStore(devToolsRenderBridge);
            const initRenderExit = yield* Effect.exit(render(initModel, Option.none()));
            if (Exit.isFailure(initRenderExit)) {
                yield* crashWith(initRenderExit.cause, Option.none());
                // NOTE: suspend instead of returning. Completing would close the
                // runtime scope and tear down the crash view; the scope must stay
                // open until the runtime is interrupted (an embedded app's dispose)
                // or the document goes away.
                return yield* Effect.never;
            }
            if (isPreserveScrollActive) {
                yield* restorePreservedScrollPosition(runtimeId);
            }
            const initCommandInvocations = isRecordingCommands
                ? assignCommandIds(initCommands)
                : [];
            if (isRecordingCommands) {
                yield* recordInit(initModel, initCommandInvocations);
            }
            if (subscriptions) {
                yield* forkSubscriptionFibers({
                    subscriptions,
                    initModel,
                    modelPubSub,
                    runtimeScope,
                    maybeSlowSubscriptionDependencies,
                    enqueueMessageEffect,
                    provideAllResources,
                    crashWith,
                });
            }
            yield* forkManagedResourceFibers({
                managedResourceRefs,
                initModel,
                modelPubSub,
                runtimeScope,
                enqueueMessageEffect,
                crashWith,
            });
            // NOTE: registered before the boot buffer drains, so an interrupt
            // landing anywhere after this yield tears down with the flag set
            // (finalizers are LIFO; this one runs before every
            // earlier-registered teardown, including the container-restoring
            // patch whose OnUnmount dispatches must be dropped). An interrupt
            // landing before this yield tears down with isBootComplete still
            // false, so every dispatch buffers and dies with the closure.
            // Either way no Message is processed against a closing runtime.
            yield* Effect.addFinalizer(() => Effect.sync(() => {
                status.isRuntimeDisposed = true;
                // NOTE: cancel any queued render frame or fallback timer so a
                // disposed runtime neither leaks timers nor repaints a released
                // container, and settle any waiter parked on `Render.afterCommit`.
                cancelScheduledFrame();
                // NOTE: a transition outliving the runtime would keep animating
                // over a container the teardown is about to restore.
                skipPendingViewTransition();
            }));
            // NOTE: init Commands fork as the last act of boot, exactly where
            // the old queue's drain loop used to start. Together with the
            // isBootComplete barrier this guarantees no Command result (or any
            // other Message) is processed until the init render has painted
            // initModel and every boot subsystem (DevTools store, Subscriptions,
            // ManagedResources, ports) is attached. forkCommand also defers each
            // start by a microtask, so a fully synchronous init Command still
            // delivers its result asynchronously.
            if (isRecordingCommands) {
                for (const { command, id } of initCommandInvocations) {
                    forkCommand(
                    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
                    command, Option.none(), id);
                }
            }
            else {
                for (const command of initCommands) {
                    forkCommand(
                    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
                    command, Option.none());
                }
            }
            completeBoot();
            // NOTE: suspend forever. Messages are processed synchronously on
            // the dispatching stack and render frames run as plain rAF
            // callbacks, so this fiber's only remaining job is keeping the
            // runtime scope open until interruption (an embedded app's dispose)
            // or the document goes away.
            return yield* Effect.never;
        })).pipe(animationFrameRuntime.provide, Effect.provideService(RenderCommit, commitNotifier.service), Effect.provideService(DialogRuntime, {
            isActive: () => Option.match(maybeRuntimeStatus, {
                onNone: () => true,
                onSome: status => !status.isCrashed && !status.isRuntimeDisposed,
            }),
            register: id => {
                dialogIds.add(id);
            },
            unregister: id => {
                dialogIds.delete(id);
            },
        }));
    };
    const start = (preservedModel) => startWith(Option.none(), preservedModel, 'Fresh');
    const program = {
        runtimeId,
        start,
        ports,
    };
    runtimeInternals.set(program, {
        startWith: (maybeConnector, preservedModel, bootMode, flags, buildId) => startWith(maybeConnector, preservedModel, bootMode, flags, buildId),
        kind,
        isEmbedActive: false,
        maybeActiveFiber: Option.none(),
    });
    return program;
};
