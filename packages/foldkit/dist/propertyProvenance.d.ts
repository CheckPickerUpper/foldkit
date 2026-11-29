/** Records `value` as markup `h.InnerHTML` wrote. The value itself is the mark,
 *  so a later generic write to `innerHTML` no longer matches and the markup it
 *  wrote is never treated as trusted.
 *
 * @internal
 */
export declare const markTrustedInnerHtml: (props: Record<string, unknown>, value: string) => void;
/** Records `name` as a property a builder wrote without claiming it is markup:
 *  an internal `Prop`, which is also what a `CustomElement.define` property
 *  factory produces.
 *
 * @internal
 */
export declare const markClientOnlyProperty: (props: Record<string, unknown>, name: string) => void;
/** Drops the client-only mark from `name`, for a typed attribute builder
 *  overwriting a property a generic write left behind.
 *
 * @internal
 */
export declare const unmarkClientOnlyProperty: (props: Record<string, unknown>, name: string) => void;
/** Whether `props.innerHTML` is the markup `h.InnerHTML` wrote, rather than an
 *  arbitrary property that happens to carry that name.
 *
 * @internal
 */
export declare const hasTrustedInnerHtml: (props: Readonly<Record<string, unknown>> | undefined) => boolean;
/** Whether `name` is a client-only DOM property rather than the HTML attribute
 *  it is named after.
 *
 * @internal
 */
export declare const isClientOnlyProperty: (props: Readonly<Record<string, unknown>> | undefined, name: string) => boolean;
//# sourceMappingURL=propertyProvenance.d.ts.map