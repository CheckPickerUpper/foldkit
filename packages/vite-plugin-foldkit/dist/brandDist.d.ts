/** Result of {@link brandDistDirectory}: per-file branding counts. */
export type BrandDistResult = Readonly<{
    brandedCount: number;
    skippedCount: number;
}>;
/**
 * Brands every compiled `.js` file under `<packageRoot>/dist` in place by
 * applying {@link transformViewIdentity} to each one, so packages such as
 * `@foldkit/ui` and `@foldkit/devtools` ship dist output whose view functions
 * carry identities without requiring consumers to run the Vite plugin over
 * `node_modules`.
 *
 * Module ids follow the `/virtual/<packageName>/<relativePath>` scheme
 * against a `/virtual` synthetic root, so identities are stable across
 * machines and never leak build-host paths. Files the transform returns
 * `null` for (no functions, or already branded) are counted as skipped.
 */
export declare const brandDistDirectory: (packageRoot: string, packageName: string) => BrandDistResult;
//# sourceMappingURL=brandDist.d.ts.map