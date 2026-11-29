import { type RenderedApplication } from './server.js';
/** Options for {@link injectIntoTemplate}.
 *
 * @experimental Ships from `foldkit/experimental/server`; expect breaking changes while the API settles.
 */
export type InjectIntoTemplateOptions = Readonly<{
    /** The `id` of the exact `<div id="..."></div>` placeholder the rendered
     *  markup replaces. Defaults to `'root'`. */
    containerId?: string;
}>;
/**
 * Places a rendered page into an HTML template.
 *
 * The rendered markup (root element plus the flags payload script) replaces
 * the empty container element, so the booting runtime finds the root by its
 * `data-foldkit-app` stamp and hydrates in place. The `Document` head fields
 * are stamped into the shell so the served HTML is correct before the runtime
 * boots: `title` replaces the `<title>` text, `lang` and `dir` are set on the
 * `<html>` element, `canonical` replaces the `href` of a
 * `<link rel="canonical">` element, and `ogUrl` replaces the `content` of a
 * `<meta property="og:url">` element. A field the render omits, or a head
 * element the template does not carry, leaves the template untouched at that
 * spot.
 *
 * The template is parsed with an HTML tokenizer, so every mutation targets a
 * real element rather than a byte pattern. The container contract is
 * deliberately exact: the template must contain one `<div id="root"></div>`
 * placeholder, or the equivalent for `containerId`, with no additional
 * attributes and no content. It must also contain exactly one `<title>`
 * element in its head. Throws when either required location is missing or
 * appears more than once.
 *
 * Pass the `RenderedApplication` returned by `renderToString` unchanged. A
 * hydratable value must parse as exactly one top-level element carrying one
 * nonempty root stamp and build stamp, optionally followed by one matching
 * top-level JSON Flags script. Static output may contain one element, text, or
 * comment root, or no body output. The helper rejects additional top-level
 * content, ambiguous handoff markers, and source that the HTML parser drops,
 * splits, moves, or reconstructs before insertion. It also refuses to place a
 * hydratable application in a template that already contains one. Static body
 * output may be inserted beside a hydratable application because no runtime
 * adopts it. Each insertion still applies that render's `Document` head
 * fields.
 *
 * This helper is pure with no module state, so a host process may import it
 * directly even when the render itself must stay inside the server entry's
 * module graph.
 *
 * @example
 * ```typescript
 * const page = injectIntoTemplate(template, rendered)
 * ```
 *
 * @experimental Ships from `foldkit/experimental/server`; expect breaking changes while the API settles.
 */
export declare const injectIntoTemplate: (template: string, rendered: RenderedApplication, options?: InjectIntoTemplateOptions) => string;
//# sourceMappingURL=template.d.ts.map