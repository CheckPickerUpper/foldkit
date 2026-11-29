import { parseFragment } from 'parse5';
/** Parses both scripting modes in the supplied HTML insertion context.
 * @internal
 */
export const parseFragmentModes = (context, html, options = {}) => ({
    scripted: parseFragment(context, html, {
        ...options,
        scriptingEnabled: true,
    }),
    unscripted: parseFragment(context, html, {
        ...options,
        scriptingEnabled: false,
    }),
});
