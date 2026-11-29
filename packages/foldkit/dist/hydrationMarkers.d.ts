export declare const HYDRATION_KEY_ATTRIBUTE = "data-foldkit-key";
export declare const HYDRATION_IDENTITY_ATTRIBUTE = "data-foldkit-identity";
/** The marker value for a vnode key, or `undefined` for a key the hydration
 *  handoff does not support (`NaN` or a symbol, both of which the server
 *  refuses in hydratable output).
 *
 * @internal
 */
export declare const hydrationKeyMarker: (key: PropertyKey) => string | undefined;
/** The marker value for a compiler-assigned view identity.
 *
 * @internal
 */
export declare const hydrationIdentityMarker: (identity: string) => string;
//# sourceMappingURL=hydrationMarkers.d.ts.map