import { Array, Option, Record, Schema, pipe } from 'effect';
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { searchForWorkspaceRoot } from 'vite';
import { crawlFrameworkPkgs, findDepPkgJsonPath } from 'vitefu';
const FOLDKIT_SINGLETON_PACKAGES = [
    'foldkit',
    '@foldkit/ui',
    '@foldkit/devtools',
];
/** Tests whether an import refers to a package that must share Foldkit's
 * runtime instance.
 *
 * @internal
 */
export const isFoldkitSingletonPackageSpecifier = (specifier) => Array.some(FOLDKIT_SINGLETON_PACKAGES, packageName => specifier === packageName || specifier.startsWith(`${packageName}/`));
const isFoldkitPackageName = (name) => name === 'foldkit' || name.startsWith('@foldkit/');
const decodeDependencyRecord = Schema.decodeUnknownOption(Schema.Record(Schema.String, Schema.Unknown));
const dependencyNames = (field) => Option.match(decodeDependencyRecord(field), {
    onNone: () => [],
    onSome: Record.keys,
});
const dependsOnFoldkit = (packageJson) => pipe([packageJson['dependencies'], packageJson['peerDependencies']], Array.flatMap(dependencyNames), Array.some(isFoldkitPackageName));
const toRealPath = (path) => {
    try {
        return realpathSync(path);
    }
    catch {
        return path;
    }
};
const toCrawlRoot = (root, isPreservingSymlinks) => {
    const absoluteRoot = resolve(root);
    // NOTE: The crawl and the dedupe lookup must start from the root Vite
    // resolves from: the path as given under resolve.preserveSymlinks, and its
    // realpath otherwise. Any other root makes them walk a different directory
    // chain than Vite's resolver.
    if (isPreservingSymlinks) {
        return absoluteRoot;
    }
    return toRealPath(absoluteRoot);
};
/** Finds the installed packages an application's server render must bundle
 * and the Foldkit packages Vite must deduplicate.
 *
 * @internal
 */
export const crawlFoldkitPackages = async (root, isBuild, viteUserConfig) => {
    const crawlRoot = toCrawlRoot(root, viteUserConfig.resolve?.preserveSymlinks ?? false);
    // NOTE: vitefu realpaths each dependency's package.json before comparing it
    // with workspaceRoot, including when Vite preserves symlinks. The workspace
    // boundary must use the same form so private workspace packages are found.
    const workspaceRoot = toRealPath(searchForWorkspaceRoot(crawlRoot));
    const crawl = await crawlFrameworkPkgs({
        root: crawlRoot,
        workspaceRoot,
        isBuild,
        viteUserConfig,
        isSemiFrameworkPkgByJson: dependsOnFoldkit,
    });
    const noExternal = Array.dedupe([
        ...FOLDKIT_SINGLETON_PACKAGES,
        ...crawl.ssr.noExternal,
    ]);
    const maybeResolvableSingletons = await Promise.all(Array.map(FOLDKIT_SINGLETON_PACKAGES, async (packageName) => pipe(await findDepPkgJsonPath(packageName, crawlRoot), Option.fromUndefinedOr, Option.as(packageName))));
    const dedupe = Array.getSomes(maybeResolvableSingletons);
    return { dedupe, noExternal };
};
