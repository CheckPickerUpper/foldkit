import type { Plugin } from 'vite';
/** The build id explicitly supplied through plugin configuration or the
 *  environment, or `undefined` when neither supplied a nonempty value.
 *
 * @internal Exported for tests.
 */
export declare const resolveBuildId: (configured?: string) => string | undefined;
/** The id a standalone plugin compiles for one Vite command.
 *
 * @internal Exported for tests.
 */
export declare const buildIdForCommand: (command: 'build' | 'serve', configured?: string) => string | undefined;
/** Compiles one build identity into application entries and Foldkit itself.
 *
 * @internal
 */
export declare const foldkitBuildToken: (buildId?: string, verifyFrameworkIdentity?: boolean) => Array<Plugin>;
//# sourceMappingURL=buildToken.d.ts.map