/**
 * Decides whether a client accepts an HTML response, given its `Accept`
 * header. An absent or empty header accepts anything. Otherwise the most
 * specific media range that covers `text/html` (`text/html`, then `text/*`,
 * then `*​/*`) decides, using its `q` value, so `text/html;q=0` is refused
 * even alongside `*​/*`.
 *
 * A page host renders the application for a request that accepts HTML and
 * serves a non-page response otherwise, so this is the negotiation a host runs
 * before falling through to a render.
 *
 * @experimental Ships from `foldkit/experimental/server`; expect breaking changes while the API settles.
 */
export declare const acceptsHtml: (acceptHeader: string | undefined) => boolean;
/**
 * Merges a field name into an existing `Vary` header value, parsing it as a
 * comma-separated, case-insensitive list of field names. `Vary: *` already
 * varies on everything and is returned unchanged, a token already present (in
 * any case, and distinct from a longer name that merely starts with it, such as
 * `Accept-Language` beside `Accept`) is not duplicated, and otherwise the field
 * name is appended.
 *
 * A host whose response depends on a request header must declare that header in
 * `Vary` so a shared cache does not serve one client's representation to
 * another. The dev host, reference server, and scaffold merge through this one
 * helper rather than assigning `Vary`, which would drop the fields already
 * there.
 *
 * @experimental Ships from `foldkit/experimental/server`; expect breaking changes while the API settles.
 */
export declare const varyWith: (existing: string | undefined, fieldName: string) => string;
/**
 * Merges the `Accept` field name into an existing `Vary` header value.
 *
 * A page host that negotiates HTML on the `Accept` header must declare that in
 * `Vary` so a shared cache does not serve one representation in place of the
 * other.
 *
 * @experimental Ships from `foldkit/experimental/server`; expect breaking changes while the API settles.
 */
export declare const varyWithAccept: (existing: string | undefined) => string;
/**
 * Resolves a request target against the origin the host serves, returning the
 * absolute URL to hand the server entry, or `undefined` when the target names
 * a different origin.
 *
 * A request target is not a URL. HTTP allows origin-form (`/page?q=1`) and
 * absolute-form (`http://host/page`), and a client can send a network-path
 * reference (`//elsewhere.example/page`) that resolves against no scheme at
 * all. Resolving one of those against the host origin silently adopts the
 * origin the client wrote, so an entry that derives redirects, canonical URLs,
 * cookie domains, or tenant selection from `Request.url` would take them from
 * the request rather than from the deployment. Only a target that resolves to
 * the host's own origin is accepted; a host behind a proxy that must serve a
 * different public origin passes that origin in explicitly.
 *
 * @experimental Ships from `foldkit/experimental/server`; expect breaking changes while the API settles.
 */
export declare const resolveRequestUrl: (requestTarget: string, origin: string) => string | undefined;
/** How a host should read a request that no static file answered.
 *
 * `PathAsset`: the path names an asset, whatever the request headers say, so a
 * refusal is the same for every client and needs no `Vary`.
 *
 * `DestinationAsset`: the path could be a page, and only the request's
 * `Sec-Fetch-Dest` says otherwise. A refusal here depends on that header, so it
 * has to declare it in `Vary` before a shared cache may store it: a cross-site
 * script request would otherwise seed a cached 404 for a real page.
 *
 * `Page`: nothing marks it as an asset, so the usual `Accept` negotiation
 * decides.
 *
 * @experimental Ships from `foldkit/experimental/server`; expect breaking changes while the API settles.
 */
export type RequestClassification = 'PathAsset' | 'DestinationAsset' | 'Page';
/**
 * Classifies a request that no static file answered, from its path and, when
 * the client sent one, its `Sec-Fetch-Dest`.
 *
 * A host answers a static miss by content negotiation, and a browser requests
 * scripts, stylesheets, and images with `Accept: *​/*`, which accepts HTML. A
 * request for a hashed asset that is no longer deployed would therefore be
 * answered with the application shell at 200, so a stale bundle reads as a
 * blank page rather than the 404 it is.
 *
 * The path is read first, so a request the URL alone settles is never made to
 * depend on a header the client may or may not send.
 *
 * @experimental Ships from `foldkit/experimental/server`; expect breaking changes while the API settles.
 */
export declare const classifyRequest: (requestUrl: string, fetchDestination?: string) => RequestClassification;
/**
 * Decides whether a request path resolves to the `index.html` template, the
 * way a static file server resolves it: percent-decoded, backslashes and
 * repeated separators collapsed, and dot segments resolved. A host renders the
 * application for such a request rather than serving the raw, unfilled
 * template, so `/`, `/index.html`, `/%2findex.html`, and `/foo/../index.html`
 * all resolve to it. An undecodable or null-byte path resolves to nothing.
 *
 * @experimental Ships from `foldkit/experimental/server`; expect breaking changes while the API settles.
 */
export declare const resolvesToIndexHtml: (requestUrl: string) => boolean;
/**
 * The answer a host gives for the methods it cannot hand to a server entry.
 *
 * The WHATWG `Request` constructor rejects `CONNECT`, `TRACE`, and `TRACK`, so
 * an entry can never be handed one: forwarding it turns a malformed request
 * into a 500. A host refuses them itself, with `405` and an `Allow` header
 * naming what it does forward.
 *
 * On Node only `TRACE` reaches this rule. The HTTP parser rejects `TRACK` with
 * a 400 before any handler runs, and `CONNECT` arrives on its own event rather
 * than as an ordinary request. Both are named anyway, so a host on another
 * runtime refuses them rather than handing one to `new Request`.
 *
 * Every other method reaches the entry, `OPTIONS` included. A preflight is a
 * question about a resource, so the application answers it: the entry can allow
 * one origin for one route and refuse it for another, which no host-level
 * policy could express. The Vite dev host applies Vite's CORS option only to
 * Vite-owned modules and assets. An application preflight therefore reaches
 * the entry rather than middleware a deployed host has no counterpart for.
 *
 * @experimental Ships from `foldkit/experimental/server`; expect breaking changes while the API settles.
 */
export declare const HOST_METHOD_ANSWERS: Readonly<{
    refusedStatus: number;
    allow: string;
}>;
/**
 * Whether a host refuses this method itself instead of calling the server
 * entry. See {@link HOST_METHOD_ANSWERS}.
 *
 * @experimental Ships from `foldkit/experimental/server`; expect breaking changes while the API settles.
 */
export declare const isHostSettledMethod: (method: string) => boolean;
//# sourceMappingURL=host.d.ts.map