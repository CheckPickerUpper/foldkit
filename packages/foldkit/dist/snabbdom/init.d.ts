import { type DOMAPI } from './htmldomapi.js';
import type { Module } from './module.js';
import { type VNode } from './vnode.js';
export type Options = {
    experimental?: {
        fragments?: boolean;
    };
};
/** Overrides the `import.meta.hot` gate on the dev-only duplicate sibling key
 *  warning so unit tests can force it on or off. Pass `undefined` to restore
 *  the gate. Internal, test-only. */
export declare const __overrideDuplicateKeyWarning: (isActive: boolean | undefined) => void;
export declare function init(modules: Array<Partial<Module>>, domApi?: DOMAPI, options?: Options): (oldVnode: VNode | Element | DocumentFragment, vnode: VNode, onRootPatched?: (vnode: VNode) => void) => VNode;
//# sourceMappingURL=init.d.ts.map