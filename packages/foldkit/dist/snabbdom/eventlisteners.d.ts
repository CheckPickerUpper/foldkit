import type { Module } from './module.js';
import { type VNode } from './vnode.js';
type Listener<T> = (this: VNode, ev: T, vnode: VNode) => void;
export type On = {
    [N in keyof HTMLElementEventMap]?: Listener<HTMLElementEventMap[N]> | Array<Listener<HTMLElementEventMap[N]>>;
} & {
    [event: string]: Listener<any> | Array<Listener<any>>;
};
export declare const eventListenersModule: Module;
export {};
//# sourceMappingURL=eventlisteners.d.ts.map