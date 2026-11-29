import type { Attrs } from './attributes.js';
import type { Classes } from './class.js';
import type { Dataset } from './dataset.js';
import type { On } from './eventlisteners.js';
import type { Hooks } from './hooks.js';
import type { Props } from './props.js';
import type { VNodeStyle } from './style.js';
export type Key = PropertyKey;
export declare const vnodeDataMaskKey: unique symbol;
export declare const VNodeDataMask: {
    Attrs: number;
    Class: number;
    Dataset: number;
    On: number;
    Props: number;
    Style: number;
    OnUnmount: number;
};
export interface VNode {
    sel: string | undefined;
    data: VNodeData | undefined;
    children: Array<VNode | string> | undefined;
    elm: Node | undefined;
    text: string | undefined;
    key: Key | undefined;
    /** Framework-managed identity stamped by `foldkit/brand`. Independent of
     *  `key`: it never enters the keyed index, and joins the `sameVnode`
     *  compatibility check exactly where `sel` is consulted. A mismatch
     *  replaces the node instead of patching it. */
    identity?: string;
}
export interface VNodeData<VNodeProps = Props> {
    [vnodeDataMaskKey]?: number;
    props?: VNodeProps;
    attrs?: Attrs;
    class?: Classes;
    style?: VNodeStyle;
    dataset?: Dataset;
    on?: On;
    hook?: Hooks;
    key?: Key;
    ns?: string;
    is?: string;
    [key: string]: any;
}
export declare function vnode(sel: string | undefined, data: any | undefined, children: Array<VNode | string> | undefined, text: string | undefined, elm: Element | DocumentFragment | Text | undefined): VNode;
//# sourceMappingURL=vnode.d.ts.map