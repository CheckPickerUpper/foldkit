import { Data } from 'effect';
import { type VNode } from '../vdom.js';
/** Why a lazy call ran its view instead of reusing the cached result. */
export type LazyMissReason = Data.TaggedEnum<{
    NoCachedEntry: {};
    FunctionChanged: {};
    FrameChanged: {};
    ArgumentCountChanged: Readonly<{
        previousCount: number;
        currentCount: number;
    }>;
    ArgumentsChanged: Readonly<{
        indices: ReadonlyArray<number>;
    }>;
}>;
/** @internal Constructors and matching for lazy cache miss reasons. */
export declare const LazyMissReason: Data.TaggedEnum.Constructor<{
    readonly _tag: "ArgumentCountChanged";
    readonly previousCount: number;
    readonly currentCount: number;
} | {
    readonly _tag: "ArgumentsChanged";
    readonly indices: ReadonlyArray<number>;
} | {
    readonly _tag: "FrameChanged";
} | {
    readonly _tag: "FunctionChanged";
} | {
    readonly _tag: "NoCachedEntry";
}>;
/** The result of a lazy cache lookup. `slot` identifies the `createLazy` or
 *  `createKeyedLazy` instance. `key` is undefined for unkeyed calls, and
 *  `missReason` is undefined when the cached result is reused. */
export type LazyResolution = Readonly<{
    slot: object;
    key: PropertyKey | undefined;
    missReason: LazyMissReason | undefined;
}>;
/** @internal Reports lazy cache hits and misses while `run` executes.
 *  Restores the previous observer when `run` returns or throws. */
export declare const observeLazyResolutions: <A>(observer: (resolution: LazyResolution) => void, run: () => A) => A;
/** Creates a memoization slot for a view function. A cache hit returns the
 *  cached VNode without re-running the view. The function reference, runtime
 *  registry, dispatchers, Mount render owner, and every argument must equal
 *  the preceding call. Snabbdom's `patchVnode` short-circuits on the same VNode
 *  reference, skipping both construction and subtree diffing.
 *
 *  The runtime frame is part of the cache key because event handlers and
 *  Mounts close over the frame active when the VNode was built. Reusing a
 *  VNode from another frame would misroute events or retain the wrong Mount
 *  lifecycle owner.
 *
 *  The cached VNode must be rendered at a single position in the tree.
 *  Snabbdom tracks the real DOM through each VNode's mutable `.elm` field
 *  and assumes one VNode per position. Rendering the same cached VNode at
 *  two positions causes patches to collide and can duplicate or misplace
 *  DOM nodes. If the same content needs to appear in multiple positions,
 *  create one slot per position. */
export declare const createLazy: () => (<Args extends ReadonlyArray<unknown>>(fn: (...args: Args) => VNode | null, args: Args) => VNode | null);
/** Retention policy for a keyed view cache. `None` retains every key.
 *  `AbsentFromRender` releases entries unused by a completed render. */
export type KeyedLazyEviction = 'None' | 'AbsentFromRender';
/** Options for {@link createKeyedLazy}. `evict` defaults to `AbsentFromRender`. */
export type KeyedLazyConfig = Readonly<{
    evict?: KeyedLazyEviction;
}>;
/** Creates a keyed memoization map for one view function rendered under many
 *  keys. Each key gets its own independent cache slot, compared exactly the way
 *  `createLazy` compares its single slot: on each render, only the keys whose
 *  function reference, dispatch, or arguments changed by reference are
 *  recomputed. For example: a list rendering one row view per item, a detail
 *  view rendering one entity per route, or one view function rendered at two
 *  call sites.
 *
 *  Key by the identifier that already gives the rendered thing its DOM
 *  identity. A row keyed `todo.id` through `h.keyed` memoizes under `todo.id`;
 *  a detail page keyed `post.slug` memoizes under `post.slug`. Reusing that one
 *  identifier keeps the memo and the DOM invalidating together.
 *
 *  Each entry holds the cached VNode, and that VNode holds its DOM element on
 *  `.elm`. A key that stays in the map keeps that element alive.
 *
 *  By default, entries unused by a completed render are released. This bounds
 *  the keyed cache to entries used by the latest completed render, including
 *  entries beneath a cached parent. Cache writes roll back if view construction
 *  fails. Each runtime or server render has its own cache, so separate apps and
 *  requests cannot evict each other.
 *
 *  Pass `{ evict: 'None' }` to retain entries across renders where their keys
 *  are absent. Use explicit retention only with a bounded set, such as an
 *  entity registry, a route table, or fixed call sites. Every retained entry
 *  holds its VNode and DOM element after that element leaves the document.
 *
 *  Like `createLazy`, each key's cached VNode must be rendered at a single
 *  position in the tree. If the same content needs to appear in multiple
 *  positions, give each position its own key. */
export declare const createKeyedLazy: (config?: KeyedLazyConfig) => (<Args extends ReadonlyArray<unknown>>(key: PropertyKey, fn: (...args: Args) => VNode | null, args: Args) => VNode | null);
//# sourceMappingURL=lazy.d.ts.map