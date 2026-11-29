import { Array, Effect, Option, PubSub, Stream, SubscriptionRef, } from 'effect';
import { createDevToolsStore, } from '../devTools/store.js';
import { extractSubmodelInfo, isTagged } from '../devTools/submodelPath.js';
import { startWebSocketBridge } from '../devTools/webSocketBridge.js';
import { MountRuntime, liveViewStateChanges, } from '../mount/index.js';
import { resolveDevToolsConfig, resolveDevToolsKeyframeInterval, resolveDevToolsMaxEntries, resolveExcludeFromHistoryTags, } from './devToolsConfig.js';
const toCommandRecord = ({ id, command }) => command.args !== undefined
    ? {
        id,
        name: command.name,
        args: command.args,
        maybeSubmodelPath: Option.none(),
    }
    : { id, name: command.name, maybeSubmodelPath: Option.none() };
/**
 * Builds the DevTools integration for one runtime from the `devTools`
 * config. `update` and `maybeFreezeModel` drive time-travel replay, and
 * `enqueueMessageEffect` is how Messages sent over the WebSocket bridge
 * reach the queue.
 */
export const makeDevToolsIntegration = ({ devTools, update, maybeFreezeModel, enqueueMessageEffect, }) => Effect.gen(function* () {
    const resolvedDevTools = resolveDevToolsConfig(devTools);
    const excludeFromHistoryTags = resolveExcludeFromHistoryTags(devTools);
    const devToolsMaxEntries = resolveDevToolsMaxEntries(devTools);
    const devToolsKeyframeInterval = resolveDevToolsKeyframeInterval(devTools);
    let currentViewState = 'Live';
    const maybeViewStatePubSub = Option.isSome(resolvedDevTools)
        ? Option.some(yield* PubSub.unbounded({
            replay: 1,
        }))
        : Option.none();
    const viewStateChanges = Option.match(maybeViewStatePubSub, {
        onNone: () => liveViewStateChanges,
        onSome: viewStatePubSub => {
            PubSub.publishUnsafe(viewStatePubSub, currentViewState);
            return Stream.fromPubSub(viewStatePubSub);
        },
    });
    const setViewState = (nextViewState) => {
        if (nextViewState === currentViewState) {
            return;
        }
        currentViewState = nextViewState;
        if (Option.isSome(maybeViewStatePubSub)) {
            PubSub.publishUnsafe(maybeViewStatePubSub.value, nextViewState);
        }
    };
    const readViewState = () => currentViewState;
    // NOTE: the DevTools store is installed at most once during boot and
    // never replaced. Caching it in a closure variable avoids a
    // `Ref.get` on every message and on every render frame (the
    // store powers the pause check). Plain `null` rather than `Option`:
    // the hot path only ever presence-checks it, and the check should
    // stay a bare comparison.
    let devToolsStore = null;
    const mountRuntime = MountRuntime.of({
        captureViewStateChanges: () => Stream.concat(Stream.make(currentViewState), viewStateChanges).pipe(Stream.changes),
    });
    const isPausedNow = () => devToolsStore !== null &&
        SubscriptionRef.getUnsafe(devToolsStore.stateRef).isPaused;
    // NOTE: recording is gated on the DevTools store because the store
    // is the only consumer. Without the gate every Mount start and end
    // in a production frame would allocate a record just to be sliced
    // and dropped.
    const mountStartBuffer = [];
    const mountEndBuffer = [];
    const mountTracker = {
        started: (name, args) => {
            if (devToolsStore === null) {
                return;
            }
            mountStartBuffer.push(args === undefined ? { name } : { name, args });
        },
        ended: (name, args) => {
            if (devToolsStore === null) {
                return;
            }
            mountEndBuffer.push(args === undefined ? { name } : { name, args });
        },
    };
    const drainMountEvents = () => {
        const starts = mountStartBuffer.slice();
        const ends = mountEndBuffer.slice();
        mountStartBuffer.length = 0;
        mountEndBuffer.length = 0;
        return { starts, ends };
    };
    const installDevToolsStore = ({ renderReplay, markRenderPending, }) => Option.match(resolvedDevTools, {
        onNone: () => Effect.void,
        onSome: ({ position, mode, maybeBanner, maybeOverlay }) => Effect.gen(function* () {
            // NOTE: when excludeFromHistory is active, the runtime drops
            // excluded Messages from the recorded history. Replay walks the
            // recorded entries forward from the nearest keyframe. With
            // exclusion, the dropped Messages aren't in that walk, so any
            // cumulative state they would have produced is missing from the
            // replayed model. Setting keyframeInterval to 1 stores a full
            // snapshot on every recorded entry, so time-travel becomes a
            // direct lookup that reflects the real live state at the moment
            // the entry was recorded.
            const isExcludingMessages = excludeFromHistoryTags.size > 0;
            const store = yield* createDevToolsStore({
                /* eslint-disable @typescript-eslint/consistent-type-assertions */
                replay: (model, message) => {
                    const replayUpdate = update(model, message);
                    return maybeFreezeModel(replayUpdate.model);
                },
                /* eslint-enable @typescript-eslint/consistent-type-assertions */
                render: renderReplay,
                markRenderPending,
            }, {
                ...(devToolsKeyframeInterval !== undefined && {
                    keyframeInterval: devToolsKeyframeInterval,
                }),
                ...(devToolsMaxEntries !== undefined && {
                    maxEntries: devToolsMaxEntries,
                }),
                // NOTE: exclusion forces keyframeInterval to 1 regardless of any
                // configured value, since excluded Messages are never replayed
                // and a denser interval would leave gaps in the replayed model.
                // Spread last so it wins over `keyframeInterval` above.
                ...(isExcludingMessages && { keyframeInterval: 1 }),
            });
            devToolsStore = store;
            // NOTE: the boot records init through `recordInit` after the init
            // render, so the mount buffer reflects the Mounts that fired on the
            // first paint.
            yield* Option.match(maybeOverlay, {
                onNone: () => Effect.void,
                onSome: overlay => overlay(store, position, mode, maybeBanner),
            });
            if (import.meta.hot) {
                const maybeMessageSchema = devTools !== undefined && devTools !== false
                    ? Option.fromNullishOr(devTools.Message)
                    : Option.none();
                yield* startWebSocketBridge(store, import.meta.hot, 
                /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
                message => enqueueMessageEffect(message), 
                /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
                maybeMessageSchema);
            }
        }),
    });
    const recordInit = (initModel, initCommands) => Effect.gen(function* () {
        const initMountEvents = drainMountEvents();
        if (devToolsStore !== null) {
            yield* devToolsStore.recordInit(initModel, Array.map(initCommands, toCommandRecord), initMountEvents.starts);
        }
    });
    const attachRenderedMounts = () => {
        if (devToolsStore !== null) {
            const mountEvents = drainMountEvents();
            Effect.runFork(devToolsStore.attachRenderedMounts(mountEvents.starts, mountEvents.ends));
        }
    };
    const recordMessage = (message, currentModel, nextModel, commands) => {
        // NOTE: store writes go through `Effect.runFork`, not
        // `Effect.runSync`. Both complete inline when the store's state
        // Ref is uncontended (the always case on this path), but a
        // DevTools fiber holding the Ref's permit across a yield would
        // make `runSync` throw and crash the app; `runFork` parks and
        // finishes the write when the permit frees, and the Ref's FIFO
        // permit queue preserves write order.
        if (devToolsStore !== null) {
            const store = devToolsStore;
            /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
            const tag = message._tag;
            const isModelChanged = currentModel !== nextModel;
            if (!excludeFromHistoryTags.has(tag)) {
                Effect.runFork(store.recordMessage(
                /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
                message, currentModel, nextModel, Array.map(commands, toCommandRecord), isModelChanged));
            }
            else if (isModelChanged) {
                Effect.runFork(store.updateLatestModel(nextModel));
            }
        }
    };
    const recordCommandResult = (id, message) => {
        if (devToolsStore === null) {
            return;
        }
        const submodelPath = isTagged(message)
            ? extractSubmodelInfo(message._tag, message).submodelPath
            : [];
        Effect.runFork(devToolsStore.recordResolvedCommand(id, submodelPath));
    };
    const resumeDevTools = Effect.suspend(() => devToolsStore !== null ? devToolsStore.resume : Effect.void);
    return {
        isRecordingCommands: Option.isSome(resolvedDevTools),
        mountTracker,
        mountRuntime,
        drainMountEvents,
        readViewState,
        setViewState,
        isPausedNow,
        installDevToolsStore,
        resumeDevTools,
        recordInit,
        recordMessage,
        recordCommandResult,
        attachRenderedMounts,
    };
});
