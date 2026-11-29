/** DOM properties whose attribute is present or absent rather than valued.
 *
 * @internal */
export declare const BOOLEAN_PROPERTIES: ReadonlySet<string>;
/** DOM properties whose name differs from the attribute they reflect.
 *
 * @internal */
export declare const RENAMED_PROPERTY_ATTRIBUTES: Readonly<Record<string, string>>;
/** DOM properties whose value is written as the same-named attribute verbatim.
 *
 * @internal */
export declare const PASSTHROUGH_PROPERTIES: ReadonlySet<string>;
/** The property names that are universal HTML global attributes.
 *
 * @internal */
export declare const GLOBAL_ATTRIBUTE_PROPERTIES: ReadonlySet<string>;
/** @internal */
export declare const FOREIGN_REPRESENTABLE_PROPERTIES: ReadonlySet<string>;
/** The HTML attribute a typed builder's DOM property reflects, or `undefined`
 *  when the property is not one the tables above describe.
 *
 * @internal */
export declare const reflectedAttributeName: (propertyName: string) => string | undefined;
/** @internal */
export declare const toHtmlAttributeName: (name: string) => string;
export declare const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
export declare const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
export declare const MATHML_NAMESPACE = "http://www.w3.org/1998/Math/MathML";
/** The attribute name produced by parsing HTML source in the given namespace.
 *
 * @internal
 */
export declare const parsedAttributeName: (namespace: string | undefined | null, name: string) => string;
/** Whether assigning a typed property can be represented by parsed HTML for
 * the target element.
 *
 * @internal
 */
export declare const isHtmlPropertyRepresentable: (tagName: string, propertyName: string) => boolean;
/** The attribute spelling produced by assigning a typed property on a fresh
 * element.
 *
 * @internal
 */
export declare const serializedHtmlPropertyValue: (tagName: string, propertyName: string, value: unknown) => string;
/** Refuses style entries whose property assignment and serialized declaration
 * can describe different CSS.
 *
 * @internal
 */
export declare const assertStyleIsRepresentable: (style: Readonly<Record<string, unknown>>) => void;
/** The CSS declaration name corresponding to a CSSStyleDeclaration property.
 *
 * @internal
 */
export declare const serializedStylePropertyName: (name: string) => string;
/** A style object keyed by the declaration names shared by CSSOM and HTML.
 *
 * @internal
 */
export declare const normalizedStyleProperties: (style: Readonly<Record<string, unknown>>) => Record<string, string>;
/** Inline style source whose parsed declarations match fresh CSSOM property
 * assignment, excluding Snabbdom lifecycle controls.
 *
 * @internal
 */
export declare const serializedStyleAttribute: (style: Readonly<Record<string, unknown>>) => string | undefined;
/** The value of an HTML attribute written under any ASCII casing, or
 *  `undefined` when no spelling of it is present.
 *
 * @internal */
export declare const htmlAttributeValue: (attributes: Readonly<Record<string, unknown>> | undefined, name: string) => unknown;
//# sourceMappingURL=domReflection.d.ts.map