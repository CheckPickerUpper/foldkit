import type { Plugin } from 'vite';
/** Options for serving server-rendered pages from the Vite dev server. */
export type FoldkitSsrOptions = Readonly<{
    /**
     * Module path of the server entry, resolved by Vite (e.g.
     * `'/src/entry.server.ts'`). The module must export a `renderPage`
     * function taking a Web `Request` and returning a
     * `Promise<EntryResult>`.
     */
    serverEntry: string;
    /**
     * Root-relative browser script entry for a code-rendered document. The server entry must
     * also export `renderDocument(application, assets)`. When absent, the dev
     * host uses `index.html` for a custom template-based build pipeline.
     */
    clientEntry?: string;
    /**
     * The `id` of the empty container element in `index.html` the rendered
     * markup replaces. Defaults to `'root'`.
     */
    containerId?: string;
    /**
     * The origin the entry sees as `Request.url`, such as
     * `'https://app.example'`. Defaults to the origin the dev server itself
     * resolved from its own configuration.
     *
     * The origin is deployment configuration rather than something a request
     * carries. A client chooses its own `Host` header, and Vite accepts IP
     * literals and (with `allowedHosts`) arbitrary names, so deriving the origin
     * from the request would let the client pick the redirects, canonical URLs,
     * and cookie domains an entry builds from `Request.url`. Set this when the
     * dev server sits behind a proxy or TLS terminator that serves a different
     * public origin.
     */
    origin?: string;
    /**
     * The deployment id compiled into a server entry when `foldkitSsr` is used
     * as a standalone plugin. It defaults to `FOLDKIT_BUILD_ID`, or to the fixed
     * development id in serve mode. The aggregate `foldkit` plugin supplies its
     * top-level `buildId` here automatically.
     *
     * The value is public in rendered HTML, so it must not be a secret.
     */
    buildId?: string;
    /**
     * Skip the stand-down warning when the `ssr` environment is not runnable.
     * The aggregate plugin sets this when `ssr.build` is on, because production
     * still needs `serverEntry` and the host is supposed to serve.
     */
    quietStandDown?: boolean;
}>;
/**
 * Serves server-rendered pages from the Vite dev server.
 *
 * Vite retains ownership of configured proxies, source modules, HMR, and
 * assets. Requests that fall through load the server entry through Vite's SSR
 * module loader, call its `renderPage` with a Web `Request`, and send the
 * resulting Web `Response`. Vite's host validation applies before either
 * owner. Foldkit then validates and normalizes the request target before Vite
 * or the server entry can resolve it. Vite's CORS option applies only to
 * Vite-owned responses, while the server entry owns CORS for application
 * responses. Server entry edits take effect without a restart.
 */
export declare const foldkitSsr: (options: FoldkitSsrOptions) => Plugin;
//# sourceMappingURL=ssr.d.ts.map