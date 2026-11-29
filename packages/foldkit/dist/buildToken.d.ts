/** The build id compiled into this Foldkit artifact, when one was supplied.
 * @internal */
export declare const injectedBuildId: string | undefined;
/** Uses an explicit build id when present and the compiled artifact id otherwise.
 * @internal */
export declare const buildIdOrInjected: (buildId: string | undefined) => string | undefined;
/** The attribute a hydratable render stamps the build id onto. */
export declare const HYDRATION_BUILD_ATTRIBUTE = "data-foldkit-build";
//# sourceMappingURL=buildToken.d.ts.map