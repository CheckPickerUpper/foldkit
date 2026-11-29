import { Schema } from 'effect';
import nodePath from 'node:path';
import type { Plugin } from 'vite';
/** How a build materializes the URLs a server entry can render. */
export type FoldkitPrerenderOptions = Readonly<{
    /**
     * The paths to generate. Defaults to the `prerenderPaths` the server entry
     * exports, so the application names its own static routes.
     */
    paths?: ReadonlyArray<string>;
    /**
     * The origin used for `Request.url` while generating, such as
     * `'https://app.example'`. This option does not set canonical or Open Graph
     * metadata. It affects those fields only when the server entry derives them
     * from `Request.url`, in which case it should match the published origin.
     */
    origin?: string;
}>;
/** How `vite build` builds a server entry and what it generates from it. */
export type FoldkitBuildOptions = Readonly<{
    /** Root-relative browser script entry resolved by Vite, such as `'/src/entry.ts'`. Import stylesheets from this module. */
    clientEntry: string;
    /** Where the browser build is written. */
    clientOutDir?: string;
    /** Where the server build is written. */
    serverOutDir?: string;
    /**
     * Generate static HTML for a set of URLs after both builds. `true` takes the
     * paths from the entry's `prerenderPaths` export.
     */
    prerender?: boolean | FoldkitPrerenderOptions;
}>;
/** Vite module id of the fetch handler Foldkit emits as the server entry. */
export declare const FOLDKIT_FETCH_MODULE_ID = "virtual:foldkit/fetch";
/**
 * What an `ssr.build` build produced, written beside the server bundle.
 *
 * An SSR host serves generated paths as files and sends requests without a
 * matching file to the server entry. A static-only SSG host serves the files
 * and leaves other paths as misses.
 */
export declare const FoldkitBuildManifest: Schema.Struct<{
    /**
     * The shape of this document. A consumer decodes before reading and refuses
     * a version it does not know, so a manifest written by a newer Foldkit is a
     * clear refusal rather than a field silently read as undefined.
     */
    readonly schemaVersion: Schema.Literals<readonly [1]>;
    /**
     * Where the browser build was written, as a POSIX path relative to the Vite
     * root. Relative and normalized so a manifest survives being moved with the
     * build it describes.
     */
    readonly client: Schema.String;
    /** Where the server build was written, on the same terms as {@link client}. */
    readonly server: Schema.String;
    /** The server build's entry file, relative to `server`. */
    readonly serverEntry: Schema.String;
    /** Every path this build generated a page for, in the order it generated. */
    readonly prerendered: Schema.$Array<Schema.String>;
}>;
/**
 * The decoded shape of `foldkit.build.json`.
 *
 * A deployment host decodes the manifest before using it. The Schema rejects
 * unknown versions rather than letting the host read missing fields.
 */
export type FoldkitBuildManifest = typeof FoldkitBuildManifest.Type;
/** Completed application build data for an in-process deployment integration. */
export declare const FoldkitBuildMetadata: Schema.Struct<{
    /** Absolute resolved Vite application root. */
    readonly root: Schema.String;
    /** Absolute resolved browser output directory. */
    readonly clientDirectory: Schema.String;
    /** Absolute resolved server output directory. */
    readonly serverDirectory: Schema.String;
    /** Absolute path to the emitted fetch handler. */
    readonly serverEntry: Schema.String;
    /** Portable data also written to `foldkit.build.json`. */
    readonly manifest: Schema.Struct<{
        /**
         * The shape of this document. A consumer decodes before reading and refuses
         * a version it does not know, so a manifest written by a newer Foldkit is a
         * clear refusal rather than a field silently read as undefined.
         */
        readonly schemaVersion: Schema.Literals<readonly [1]>;
        /**
         * Where the browser build was written, as a POSIX path relative to the Vite
         * root. Relative and normalized so a manifest survives being moved with the
         * build it describes.
         */
        readonly client: Schema.String;
        /** Where the server build was written, on the same terms as {@link client}. */
        readonly server: Schema.String;
        /** The server build's entry file, relative to `server`. */
        readonly serverEntry: Schema.String;
        /** Every path this build generated a page for, in the order it generated. */
        readonly prerendered: Schema.$Array<Schema.String>;
    }>;
}>;
/** The serializable, frozen snapshot of a completed Foldkit build. */
export type FoldkitBuildMetadata = typeof FoldkitBuildMetadata.Type;
/** The `foldkit:build` plugin's public integration API. */
export type FoldkitBuildApi = Readonly<{
    /** Configured application source entry. */
    serverEntry: string;
    /** Virtual module used to bundle the fetch handler. */
    fetchModuleId: typeof FOLDKIT_FETCH_MODULE_ID;
    /**
     * Read after a successful `await builder.buildApp()`. Throws before Foldkit
     * finalizes or after another client or server build starts. Later plugin failures
     * still require callers to await the full build successfully.
     */
    getBuildMetadata: () => FoldkitBuildMetadata;
}>;
export declare const manifestPath: (root: string, directory: string, pathApi?: typeof nodePath) => string;
export declare const renderTargetFor: (clientDirectory: string, path: string, origin: string, pathApi?: typeof nodePath) => Readonly<{
    url: URL;
    file: string;
}>;
/**
 * Builds a Web `fetch` handler alongside the browser build, and generates
 * static HTML from the server entry, inside one `vite build`.
 *
 * Vite builds both environments, so a deployment target that runs `vite build`
 * gets the browser and server bundles. The `fetch` handler and generated pages
 * use the server entry's `renderDocument` export with the emitted browser assets.
 * The browser build has a script input and emits no HTML until prerendering.
 * The server bundle's default export is `{ fetch }`.
 */
export declare const foldkitBuild: (serverEntry: string, options: FoldkitBuildOptions) => Plugin<FoldkitBuildApi>;
//# sourceMappingURL=build.d.ts.map