import { memoizedVNodes } from '../vdom.js';
import { beginBoundaryWrapTransaction, commitBoundaryWrapTransaction, composeBoundary, deregisterBoundaryWrap, registerBoundaryWrap, rollbackBoundaryWrapTransaction, } from './boundary.js';
import { isChildAttribute } from './childAttribute.js';
import { clearRuntime, getCurrentFrame, pushBoundary, pushFrame, } from './runtimeSingleton.js';
// NOTE: string key (not Symbol) so SubmodelView types from different
// module instances (e.g. pnpm hoisting variations) stay structurally
// compatible.
const SUBMODEL_MESSAGE_BRAND = '__submodelMessage';
/** Defines the view function of a Submodel, a child component embedded
 *  via `h.submodel`.
 *
 *  The runtime supplies the view's `h` builder, typed by the Submodel's
 *  own Message. It is the only builder whose handlers route through this
 *  Submodel's boundary, so a Message from another Message universe is a
 *  type error at the handler call site. A helper this view delegates to
 *  takes `h` as an ordinary parameter; markup owned by an ancestor arrives
 *  pre-built through a `viewInputs` slot callback, which the runtime
 *  executes in the ancestor's boundary.
 *
 *  Use this ONLY for views that will be embedded via `h.submodel`. Plain
 *  view functions (page-level render functions, helper render functions
 *  that compose Html, etc.) don't need to be defined this way. Write
 *  them as ordinary `(model, h) => Html` functions.
 *
 *  Explicit type arguments are required because the Model and ViewInputs
 *  parameters cannot drive inference on their own.
 *
 *  `Message` defaults to `never` so that omitting them fails loudly. Nothing in
 *  the parameter list can infer it, so without the default it would widen to
 *  `unknown` and the builder would accept any Message at all, which is exactly
 *  the confusion this type is meant to prevent. */
export const defineView = (fn) => 
// NOTE: The cast attaches the SUBMODEL_MESSAGE_BRAND to the runtime
// function value at the type level only. `h.submodel` reads the brand
// at the embed site to type-check `toParentMessage` and to type the
// builder it hands this view. There is no runtime brand to add; the
// cast is the entire mechanism.
/* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
fn;
const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
/** Walks below the top level of `viewInputs` and throws if it finds a
 *  function. Top-level functions are auto-scoped to the parent
 *  boundary; functions nested inside an object value or array element
 *  would silently capture the child's boundary and dispatch through
 *  the child's wrapping chain, which is almost certainly not what the
 *  consumer meant. Failing loud at view-build time is cheaper than a
 *  confused bug report from a misrouted Message. */
const assertNoNestedFunctions = (viewInputs) => {
    for (const key of Object.keys(viewInputs)) {
        const value = viewInputs[key];
        if (isFrameworkBranded(value)) {
            continue;
        }
        if (isPlainObject(value) || Array.isArray(value)) {
            walkForFunctions(value, [key]);
        }
    }
};
// Framework-branded values that legitimately carry function members
// internally (e.g. `ChildAttribute.dispatch`). The walker treats these
// as opaque leaves, the same way it treats primitives.
const isFrameworkBranded = (value) => isChildAttribute(value);
const walkForFunctions = (source, path) => {
    const visit = (value, segment) => {
        const nextPath = [...path, segment];
        if (typeof value === 'function') {
            throw new Error(`Foldkit: h.submodel \`viewInputs\` may only contain functions at the ` +
                `top level. Found a function at \`viewInputs.${nextPath.join('.')}\`. ` +
                `Lift it to the top level of \`viewInputs\` so it can be auto-scoped to ` +
                `the parent boundary, or pass the value as primitive data.`);
        }
        if (isFrameworkBranded(value)) {
            return;
        }
        if (isPlainObject(value) || Array.isArray(value)) {
            walkForFunctions(value, nextPath);
        }
    };
    if (Array.isArray(source)) {
        source.forEach((element, index) => visit(element, `[${index}]`));
    }
    else if (isPlainObject(source)) {
        for (const key of Object.keys(source)) {
            visit(source[key], key);
        }
    }
};
const wrapViewInputsForOuterBoundary = (viewInputs, outerFrame) => {
    if (!isPlainObject(viewInputs)) {
        return viewInputs;
    }
    assertNoNestedFunctions(viewInputs);
    const wrapped = {};
    for (const key of Object.keys(viewInputs)) {
        const value = viewInputs[key];
        if (typeof value === 'function') {
            // Capture the parent's full frame (dispatch, context, registry,
            // boundaryId) at wrap time. The slot callback uses `pushFrame` to
            // replay that exact frame on every invocation, regardless of what
            // happens to be on the stack at call time. Without this, a
            // callback invoked from a deferred context (setTimeout, stored
            // callback) would inherit from whatever render's frame was active,
            // silently mis-binding dispatch and registry.
            wrapped[key] = (...args) => {
                pushFrame(outerFrame);
                try {
                    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
                    return value(...args);
                }
                finally {
                    clearRuntime();
                }
            };
        }
        else {
            wrapped[key] = value;
        }
    }
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    return wrapped;
};
/** Returns a copy of the vnode with a snabbdom `postdestroy` hook that
 *  deregisters this Submodel's boundary when snabbdom destroys the vnode.
 *  Composes with any existing `postdestroy` hook, including one from a
 *  Submodel nested at the same vnode.
 *
 *  snabbdom runs a vnode's `destroy` hook before it detaches that vnode's
 *  listeners and before it visits the descendants. A `destroy` hook in the
 *  subtree can make the browser fire an event on an element that still
 *  listens. For example, Chromium fires `blur` when a Mount release removes a
 *  focused element. `postdestroy` runs after every `destroy` hook
 *  in the subtree, so the wrap is still registered when that listener
 *  dispatches.
 *
 *  Copies the vnode (rather than mutating in place) so module-level
 *  cached vnodes a user might return from view are not contaminated with
 *  a hook bound to this boundary id.
 *
 *  This is what lets `h.submodel` survive cache hits from
 *  `createKeyedLazy`. When a cached vnode is reused across renders,
 *  snabbdom doesn't fire `postdestroy`, so the wrap stays registered and
 *  dispatches continue to route correctly. When the vnode is actually
 *  removed (entry deleted from a list, conditional render flips),
 *  `postdestroy` fires and the wrap is evicted: bounded memory, no leaks.
 *
 *  See `submodel.test.ts` for the cache-hit-survival and
 *  destroy-deregisters-wrap assertions. */
const withBoundaryCleanup = (vnode, registry, boundaryId, descriptor, mountOuterDispatch) => {
    const data = vnode.data ?? {};
    const hook = data.hook ?? {};
    const previousPostDestroy = hook.postdestroy;
    const compositePostDestroy = (removed) => {
        deregisterBoundaryWrap(registry, boundaryId, descriptor, mountOuterDispatch);
        if (previousPostDestroy !== undefined) {
            previousPostDestroy(removed);
        }
    };
    const wrapped = {
        ...vnode,
        data: { ...data, hook: { ...hook, postdestroy: compositePostDestroy } },
    };
    // NOTE: a memoized child view returns the same vnode by reference each render;
    // this wrapper is fresh but shares its cached children. Propagate membership
    // so dedupeSharedVNodes keeps the wrapper opaque instead of cloning that
    // cached subtree every render.
    if (memoizedVNodes.has(vnode)) {
        memoizedVNodes.add(wrapped);
    }
    return wrapped;
};
/** Implementation behind `h.submodel`. Registers the child's boundary
 *  wrap, pushes the child boundary, and invokes the child's
 *  {@link SubmodelView} with the child-typed builder. Reached only
 *  through a builder's `submodel` method, which fixes `toParentMessage`'s
 *  return to the embedding frame's Message; the html factory passes the
 *  process-wide builder singleton as `htmlBuilderSingleton`. */
export const submodel = (config, htmlBuilderSingleton) => {
    // Snapshot the parent frame BEFORE pushing the child boundary. The
    // snapshot is captured into slot-callback closures by
    // `wrapViewInputsForOuterBoundary` so they can replay the parent's
    // full frame when invoked.
    const parentFrame = getCurrentFrame();
    const registry = parentFrame.boundaryRegistry;
    const childBoundaryId = composeBoundary(parentFrame.boundaryId, config.slotId);
    const descriptor = {
        toParentMessage: 
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        config.toParentMessage,
    };
    const transaction = beginBoundaryWrapTransaction(registry);
    try {
        registerBoundaryWrap(registry, childBoundaryId, descriptor, parentFrame.mountOuterDispatch);
        // NOTE: the builder handed to the child view is the process-wide
        // singleton retyped to the child's Message. The value carries no
        // Message state (dispatch resolves from the frame pushed below), so
        // the cast is the entire mechanism, exactly like the brand cast in
        // `defineView`.
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        const childBuilder = htmlBuilderSingleton;
        let vnode;
        pushBoundary(childBoundaryId);
        try {
            if (!Object.hasOwn(config, 'viewInputs')) {
                /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
                const view = config.view;
                vnode = view(config.model, childBuilder);
            }
            else {
                const wrappedViewInputs = wrapViewInputsForOuterBoundary(
                /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
                config.viewInputs, parentFrame);
                /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
                const view = config.view;
                vnode = view(config.model, wrappedViewInputs, childBuilder);
            }
        }
        finally {
            clearRuntime();
        }
        if (vnode === null) {
            rollbackBoundaryWrapTransaction(registry, transaction);
            return null;
        }
        const vnodeWithCleanup = withBoundaryCleanup(vnode, registry, childBoundaryId, descriptor, parentFrame.mountOuterDispatch);
        commitBoundaryWrapTransaction(registry, transaction);
        return vnodeWithCleanup;
    }
    catch (error) {
        rollbackBoundaryWrapTransaction(registry, transaction);
        throw error;
    }
};
