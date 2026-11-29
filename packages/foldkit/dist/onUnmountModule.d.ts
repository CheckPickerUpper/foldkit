import { type Module, type VNodeData } from './snabbdom/index.js';
/** Opens the replay-render window used to distinguish historical VNodes from
 *  the live imperative lifecycle they temporarily replace. */
export declare const beginReplayUnmountRender: () => void;
/** Closes a successful replay-render window and discards live `OnUnmount`
 *  callbacks deferred while installing the historical view. */
export declare const endReplayUnmountRender: () => void;
/** Records an `OnUnmount` callback and the render that owns it on a VNode. */
export declare const attachOnUnmount: (data: VNodeData, dispatch: () => void) => void;
/** Dispatches the live `OnUnmount` callbacks deferred by a replay patch that
 *  failed and forced the runtime to discard the damaged DOM. Repeated destroy
 *  calls for one element are deduplicated without conflating distinct elements
 *  built from a shared VNode. */
export declare const flushReplayUnmountsAfterPatchFailure: () => void;
/** Snabbdom module that preserves a live element's `OnUnmount` ownership while
 *  replay VNodes patch it in place, then routes teardown according to whether
 *  the historical patch succeeded or required recovery. */
export declare const onUnmountModule: Module;
//# sourceMappingURL=onUnmountModule.d.ts.map