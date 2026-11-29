import type { VNode } from './snabbdom/vnode.js';
/** Synchronizes the default state that parsed HTML necessarily creates for a
 * controlled property.
 *
 * @internal
 */
export declare const synchronizeControlledDefault: (element: Element, propertyName: string, value: unknown) => void;
/** Clears default state owned by a controlled property that left a vnode.
 *
 * @internal
 */
export declare const clearControlledDefault: (element: Element, propertyName: string) => void;
export declare const restoreUncontrolledContent: (element: Element, vnode: VNode) => void;
/** Restores live state after a controlled property gives ownership to a raw
 * attribute when that property has separate current and default state.
 *
 * @internal
 */
export declare const restoreControlledStateFromRawAttribute: (element: Element, propertyName: string) => void;
/** Live and default properties jointly owned by a controlled vnode property.
 *
 * @internal
 */
export declare const controlledStatePropertyNames: (element: Element, properties: Readonly<Record<string, unknown>> | undefined) => ReadonlyArray<string>;
//# sourceMappingURL=controlledDomState.d.ts.map