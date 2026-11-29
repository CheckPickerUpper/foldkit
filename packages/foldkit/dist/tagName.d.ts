/** Extracts the tag name from a snabbdom selector, dropping any `#id` or
 *  `.class` suffix. Foldkit builds bare-tag selectors, so in practice this
 *  returns the selector unchanged, but the id/class handling keeps it correct
 *  for any selector snabbdom itself would accept. */
export declare const tagNameFromSelector: (selector: string) => string;
//# sourceMappingURL=tagName.d.ts.map