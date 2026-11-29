import type { DispatchSync } from './runtimeSingleton.js';
/** Wrapping descriptor stored per Submodel boundary. */
export type WrapDescriptor = Readonly<{
    toParentMessage: (message: unknown) => unknown;
}>;
/** Boundary id is a `|`-joined chain of Submodel slot ids. Empty
 *  string represents the root boundary. Two-level example:
 *  `"work-history|entry-abc123"`. User-supplied slot ids must not
 *  contain the separator character; {@link composeBoundary} throws when
 *  they do. */
export type BoundaryId = string;
type BoundaryWrapRegistration = Readonly<{
    _tag: 'Registration';
    boundaryId: BoundaryId;
    descriptor: WrapDescriptor;
    mountOuterDispatch: DispatchSync;
    previousDescriptor: WrapDescriptor | undefined;
    previousMountDescriptor: WrapDescriptor | undefined;
}>;
type BoundaryWrapRollback = Readonly<{
    _tag: 'Rollback';
    rollback: () => void;
}>;
type BoundaryWrapTransactionEntry = BoundaryWrapRegistration | BoundaryWrapRollback;
type BoundaryWrapTransaction = Readonly<{
    parent: BoundaryWrapTransaction | undefined;
    startIndex: number;
}>;
/** @internal Registration metadata retained by a lazy VNode cache entry. */
export type TrackedBoundaryWrap = Readonly<{
    callSite: string;
    descriptor: WrapDescriptor;
    mountOuterDispatch: DispatchSync;
}>;
/** @internal Operations on one runtime's render-scoped keyed cache. */
export type KeyedLazyRenderState = Readonly<{
    keys: () => Iterable<PropertyKey>;
    delete: (key: PropertyKey) => void;
    clear: () => void;
    isEmpty: () => boolean;
}>;
/** @internal Nested keyed-cache uses captured by a memoized view. */
export type KeyedLazyUsages = Map<KeyedLazyRenderState, Set<PropertyKey>>;
export declare const ROOT_BOUNDARY: BoundaryId;
export declare const composeBoundary: (parent: BoundaryId, childId: string) => BoundaryId;
/** Per-runtime registry of Submodel wrapping descriptors. The runtime
 *  creates one of these in `start` and reuses it across renders.
 *  `h.submodel` writes into `wraps` each render and attaches a snabbdom
 *  `postdestroy` hook that calls `deregisterBoundaryWrap` when snabbdom
 *  destroys the corresponding vnode. The dispatch path reads from `wraps` at
 *  event-fire time.
 *
 *  `boundaryDispatches` caches per-(outerDispatch, boundaryId) dispatcher
 *  closures so `requireDispatch` returns a stable reference across
 *  repeated calls with the same outerDispatch (necessary for
 *  `createLazy`'s dispatch-identity check). Keyed by outerDispatch as a
 *  WeakMap so DevTools jump-to renders with a different
 *  outerDispatch (typically a noOpDispatch that drops messages) get
 *  their own per-boundary cache. Without this two-level keying, a
 *  dispatcher created during a live render would still close over the
 *  live outerDispatch after a jump-to and silently mutate the live app.
 *
 *  `mountWraps` provides the corresponding ownership-aware path for Mount
 *  results. Unlike event handlers, a surviving live Mount can emit while a
 *  replay render's wraps occupy `wraps`. Its dispatcher therefore reads only
 *  the wraps registered by renders with the same root Mount dispatcher, while
 *  still seeing replacements from later live renders. `mountWrapOwners`
 *  records every owner that has occupied a boundary so its final
 *  `postdestroy` hook can clear entries whose earlier hooks were replaced by
 *  in-place patches.
 *
 *  `seenThisRender` tracks boundaries marked alive during the current
 *  render for duplicate-slotId detection: two `h.submodel` calls
 *  inside the same parent boundary must use different `slotId`s.
 *  Values are the call site captured at register time, surfaced when a
 *  second register collides so both locations land in the throw
 *  message. The map is cleared at the start of each render via
 *  `beginRender`. Boundaries behind a `createLazy`/`createKeyedLazy`
 *  cache hit are replayed into this map via
 *  {@link restoreBoundaryWrapsForLazyHit} so the duplicate-slotId guard
 *  catches collisions against memoized siblings, not just against siblings
 *  that re-ran this frame. It does not drive pruning; VNode `postdestroy`
 *  hooks remove a descriptor only when it is still the current entry, so an old
 *  root cannot delete a same-cycle remount.
 *
 *  `lazyTrackingStack` is a stack of maps used by `createLazy` and
 *  `createKeyedLazy` to capture which boundary registrations were marked alive
 *  during the wrapped function's first execution. On a later cache
 *  hit, the lazy helper replays the captured ids into
 *  `seenThisRender` so the duplicate-slotId guard sees them. Each
 *  active lazy invocation pushes its own map; `registerBoundaryWrap`
 *  and `restoreBoundaryWrapsForLazyHit` write to every map on the stack so an
 *  outer lazy correctly captures registrations contributed by inner lazies it
 *  wraps. The registration snapshot also lets a cache hit restore wrapping
 *  descriptors after its cached VNode was removed and later reinserted.
 *
 *  `boundaryWrapTransactionLog` and `activeBoundaryWrapTransaction` make a
 *  Submodel view's registration and lazy-cache writes transactional. If that
 *  view throws or returns `null`, every nested registration and cache entry it
 *  produced is restored because none of those VNodes will reach snabbdom and
 *  run its `postdestroy` hook. */
export type BoundaryRegistry = {
    readonly wraps: Map<BoundaryId, WrapDescriptor>;
    readonly boundaryDispatches: WeakMap<DispatchSync, Map<BoundaryId, DispatchSync>>;
    readonly mountWraps: WeakMap<DispatchSync, Map<BoundaryId, WrapDescriptor>>;
    readonly mountWrapOwners: Map<BoundaryId, Set<DispatchSync>>;
    readonly seenThisRender: Map<BoundaryId, string>;
    readonly lazyTrackingStack: Array<Map<BoundaryId, TrackedBoundaryWrap>>;
    readonly keyedLazyStates: KeyedLazyUsages;
    readonly keyedLazyTrackingStack: Array<KeyedLazyUsages>;
    renderTransaction: BoundaryWrapTransaction | undefined;
    readonly boundaryWrapTransactionLog: Array<BoundaryWrapTransactionEntry>;
    activeBoundaryWrapTransaction: BoundaryWrapTransaction | undefined;
    readonly dedupeSeen: Set<object>;
};
export declare const createBoundaryRegistry: () => BoundaryRegistry;
export declare const registerBoundaryWrap: (registry: BoundaryRegistry, boundaryId: BoundaryId, descriptor: WrapDescriptor, mountOuterDispatch: DispatchSync) => void;
/** Starts capturing boundary registrations on a fresh set pushed onto
 *  `lazyTrackingStack`. Used by `createLazy`/`createKeyedLazy` around the
 *  wrapped view function. Must be paired with {@link endLazyTracking} on
 *  the same call stack so an exception inside the view does not leak the
 *  tracking frame to a later render. */
export declare const beginLazyTracking: (registry: BoundaryRegistry) => Map<BoundaryId, TrackedBoundaryWrap>;
/** Pops the most recent tracking set. Throws when called on an empty
 *  stack to surface unmatched begin/end pairs immediately rather than
 *  silently corrupting later renders. */
export declare const endLazyTracking: (registry: BoundaryRegistry) => void;
/** @internal Captures nested render-scoped cache uses while a lazy runs. */
export declare const beginKeyedLazyTracking: (registry: BoundaryRegistry) => KeyedLazyUsages;
/** @internal Ends the matching nested keyed-cache tracking scope. */
export declare const endKeyedLazyTracking: (registry: BoundaryRegistry) => void;
/** @internal Marks a keyed entry and forwards its use into enclosing lazies. */
export declare const trackKeyedLazyUsage: (registry: BoundaryRegistry, state: KeyedLazyRenderState, key: PropertyKey) => void;
/** @internal Replays nested keyed uses when an enclosing view is cached. */
export declare const restoreKeyedLazyUsages: (registry: BoundaryRegistry, usages: KeyedLazyUsages) => void;
/** Restores boundary registrations captured during a previous lazy run and
 *  replays their ids into `seenThisRender` so the duplicate-slotId guard sees
 *  them. Also forwards them into active tracking maps so an outer lazy
 *  wrapping this cache hit captures the registrations in its own snapshot.
 *
 *  A registration that still occupies both lookup tables needs only its seen
 *  marker restored. A registration evicted when the cached VNode left the DOM
 *  is written back transactionally, so a surrounding Submodel render that
 *  later fails can still roll the cache hit back. */
export declare const restoreBoundaryWrapsForLazyHit: (registry: BoundaryRegistry, trackedBoundaries: ReadonlyMap<BoundaryId, TrackedBoundaryWrap>) => void;
/** Removes a boundary's wrap when it still matches the descriptor owned by the
 *  VNode being destroyed. A replacement registered earlier in the same patch
 *  is left intact. Called by `h.submodel`'s `postdestroy` hook when snabbdom
 *  destroys the corresponding VNode, after every `destroy` hook in that VNode's
 *  subtree has run.
 *
 *  Does not touch `boundaryDispatches`: it is a WeakMap keyed by
 *  outerDispatch, so per-outerDispatch inner Maps become unreachable and
 *  are GC'd when their outerDispatch is. Cached dispatcher closures that
 *  outlive a deregister become inert. `dispatchAcrossBoundary` throws
 *  when it cannot find an ancestor wrap, which surfaces a clear error
 *  rather than letting events from a destroyed boundary silently
 *  misroute. */
export declare const deregisterBoundaryWrap: (registry: BoundaryRegistry, boundaryId: BoundaryId, descriptor: WrapDescriptor, mountOuterDispatch: DispatchSync) => void;
/** Starts a nested transaction for boundary registrations and cache writes. */
export declare const beginBoundaryWrapTransaction: (registry: BoundaryRegistry) => BoundaryWrapTransaction;
/** Commits the active transaction. Nested writes can be rolled back until
 *  the outermost transaction commits. */
export declare const commitBoundaryWrapTransaction: (registry: BoundaryRegistry, transaction: BoundaryWrapTransaction) => void;
/** Registers a restoration callback with the active render, lazy, or Submodel
 *  transaction. Calls without an active transaction are ignored. */
export declare const registerBoundaryWrapTransactionRollback: <A>(registry: BoundaryRegistry, value: A, restore: (value: A) => void) => void;
/** Restores every boundary registration and cache write recorded since the
 *  transaction began. */
export declare const rollbackBoundaryWrapTransaction: (registry: BoundaryRegistry, transaction: BoundaryWrapTransaction) => void;
/** Resolves a message through `boundaryId`'s wrapping chain immediately,
 *  applying every `toParentMessage` from innermost to outermost against the
 *  wraps present right now, and returns a thunk that dispatches the fully
 *  wrapped message via `outerDispatch`. Unlike {@link getOrCreateBoundaryDispatch},
 *  which defers the chain lookup to fire time, this snapshots the chain at call
 *  time so the resulting thunk survives the boundary being deregistered.
 *
 *  Used by `OnUnmount`, whose dispatch runs during teardown or, after a failed
 *  replay patch, later still. Resolving eagerly while the chain is live means
 *  that dispatch does not depend on what the registry holds at teardown time.
 *  Throws here (at resolve time, boundary alive) if a wrap is
 *  somehow already missing, surfacing a real corruption rather than misrouting. */
export declare const resolveBoundaryDispatchThunk: (registry: BoundaryRegistry, outerDispatch: DispatchSync, boundaryId: BoundaryId, message: unknown) => (() => void);
/** Collects the `toParentMessage` wrapping chain for `boundaryId`, innermost
 *  ancestor first, against the wraps present right now. Folding the returned
 *  functions left-to-right over a child message reproduces exactly what
 *  {@link dispatchAcrossBoundary} dispatches, without dispatching. Returns an
 *  empty array at the root boundary. Used by `OnMount` to snapshot a
 *  Submodel-embedded mount's lift eagerly so the Scene test harness can replay
 *  it when the mount is resolved. Throws when an ancestor wrap is missing
 *  (boundary alive at call time), matching {@link dispatchAcrossBoundary}. */
export declare const boundaryMappers: (registry: BoundaryRegistry, boundaryId: BoundaryId) => ReadonlyArray<(message: unknown) => unknown>;
export declare const getOrCreateBoundaryDispatch: (registry: BoundaryRegistry, outerDispatch: DispatchSync, boundaryId: BoundaryId) => DispatchSync;
/** Returns a dispatcher for a Mount acquired inside `boundaryId`.
 *  The root dispatcher identifies the render owner: live and replay renders
 *  therefore consult separate wrap tables. Within that owner, the dispatcher
 *  resolves the current wrapping chain at emission time so a surviving Mount
 *  follows later live `toParentMessage` closures just like an event handler. */
export declare const resolveMountBoundaryDispatch: (registry: BoundaryRegistry, mountOuterDispatch: DispatchSync, boundaryId: BoundaryId) => DispatchSync;
/** Starts one top-level view pass without changing registered boundaries. */
export declare const beginRender: (registry: BoundaryRegistry) => void;
/** @internal Starts a view pass whose cache writes can be rolled back. */
export declare const beginRenderTransaction: (registry: BoundaryRegistry) => void;
/** Commits a completed render and releases unused keyed-cache entries. */
export declare const endRender: (registry: BoundaryRegistry) => void;
/** Restores cache writes from an incomplete view without pruning entries. */
export declare const abandonRender: (registry: BoundaryRegistry) => void;
/** @internal Releases every render-scoped cache owned by a runtime. */
export declare const clearKeyedLazyCaches: (registry: BoundaryRegistry) => void;
export {};
//# sourceMappingURL=boundary.d.ts.map