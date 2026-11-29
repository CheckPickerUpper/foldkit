const innerHtmlDescriptor = (element) => {
    const elementConstructor = element.ownerDocument.defaultView?.Element ?? globalThis.Element;
    const prototype = elementConstructor.prototype;
    let current = prototype;
    while (current !== null) {
        const descriptor = Object.getOwnPropertyDescriptor(current, 'innerHTML');
        if (descriptor?.get !== undefined && descriptor.set !== undefined) {
            return descriptor;
        }
        current = Object.getPrototypeOf(current);
    }
    throw new Error('[foldkit] The browser does not expose Element.innerHTML.');
};
/** Reads the platform's `Element.innerHTML`, bypassing a same-named property
 *  an autonomous custom element defines.
 *
 * @internal
 */
export const readNativeInnerHtml = (element) => {
    const value = innerHtmlDescriptor(element).get?.call(element);
    return typeof value === 'string' ? value : '';
};
/** Writes the platform's `Element.innerHTML`, bypassing a same-named property
 *  an autonomous custom element defines.
 *
 * @internal
 */
export const writeNativeInnerHtml = (element, value) => {
    innerHtmlDescriptor(element).set?.call(element, value);
};
