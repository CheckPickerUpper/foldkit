import { Match } from 'effect';
import { injectIntoTemplate, } from './template.js';
/** Constructs a rendered server entry result with optional HTTP status and
 * headers.
 *
 * @experimental Ships from `foldkit/experimental/server`; expect breaking changes while the API settles.
 */
export const Rendered = (application, options) => ({
    _tag: 'Rendered',
    application,
    ...(options?.status !== undefined ? { status: options.status } : {}),
    ...(options?.headers !== undefined ? { headers: options.headers } : {}),
});
/** Constructs a complete Web `Response` server entry result.
 *
 * @experimental Ships from `foldkit/experimental/server`; expect breaking changes while the API settles.
 */
export const Responded = (response) => ({
    _tag: 'Responded',
    response,
});
/** Turns a server entry result into the Web `Response` a host sends. Supply a
 * document renderer, or an HTML template for a host that owns one. Rendered
 * applications default to status 200 with a UTF-8 HTML content type. Complete
 * responses pass through unchanged without calling the document renderer.
 *
 * @experimental Ships from `foldkit/experimental/server`; expect breaking changes while the API settles.
 */
export const toResponse = (document, result, options) => Match.value(result).pipe(Match.tagsExhaustive({
    Responded: ({ response }) => response,
    Rendered: rendered => {
        const headers = new Headers(rendered.headers);
        if (!headers.has('content-type')) {
            headers.set('content-type', 'text/html; charset=utf-8');
        }
        return new Response(typeof document === 'function'
            ? document(rendered.application)
            : injectIntoTemplate(document, rendered.application, options), {
            status: rendered.status ?? 200,
            headers,
        });
    },
}));
