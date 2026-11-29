import { Array, Data, Effect, Option, Predicate, Record, Schema, String, flow, pipe, } from 'effect';
/**
 * Error type for route parsing failures.
 *
 * Includes optional `expected`, `actual`, and `position` fields for
 * diagnostic context when a URL segment does not match.
 */
export class ParseError extends Data.TaggedError('ParseError') {
}
const makeTerminalParser = (parser) => 
/* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
parser;
const pathToSegments = flow(String.split('/'), Array.filter(String.isNonEmpty));
/**
 * Creates a parser that matches an exact URL path segment.
 *
 * @example
 * ```ts
 * literal('users') // matches /users
 * ```
 */
export const literal = (segment) => ({
    parse: segments => Array.matchLeft(segments, {
        onEmpty: () => Effect.fail(new ParseError({
            message: `Expected '${segment}'`,
            expected: segment,
            actual: 'end of path',
            position: 0,
        })),
        onNonEmpty: (head, tail) => head === segment
            ? Effect.succeed([{}, tail])
            : Effect.fail(new ParseError({
                message: `Expected '${segment}'`,
                expected: segment,
                actual: head,
                position: 0,
            })),
    }),
    print: (_, state) => Effect.succeed({
        ...state,
        segments: [...state.segments, segment],
    }),
});
/**
 * Creates a parser for a dynamic URL segment with custom parse and print functions.
 *
 * @param label - A descriptive name used in error messages.
 * @param parse - Converts a raw URL segment string into the parsed value.
 * @param print - Converts the parsed value back into a URL segment string.
 */
export const param = (label, parse, print) => ({
    parse: segments => Array.matchLeft(segments, {
        onEmpty: () => Effect.fail(new ParseError({
            message: `Expected ${label}`,
            expected: label,
            actual: 'end of path',
            position: 0,
        })),
        onNonEmpty: (head, tail) => pipe(head, parse, Effect.map(value => [value, tail])),
    }),
    print: (value, state) => Effect.succeed({
        ...state,
        segments: [...state.segments, print(value)],
    }),
});
/**
 * Creates a parser that captures a URL segment as a named string field.
 *
 * @example
 * ```ts
 * string('slug') // parses /hello into { slug: "hello" }
 * ```
 */
export const string = (name) => param(`string (${name})`, 
/* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
segment => Effect.succeed({ [name]: segment }), record => record[name]);
/**
 * Creates a parser that captures a URL segment as a named integer field.
 *
 * Fails if the segment is not a valid integer.
 *
 * @example
 * ```ts
 * int('id') // parses /42 into { id: 42 }
 * ```
 */
export const int = (name) => param(`integer (${name})`, segment => {
    const parsed = parseInt(segment, 10);
    return isNaN(parsed) || parsed.toString() !== segment
        ? Effect.fail(new ParseError({
            message: `Expected integer for ${name}`,
            expected: 'integer',
            actual: segment,
        }))
        : /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
            Effect.succeed({ [name]: parsed });
}, record => record[name].toString());
export const __isSingleSegment = (segment) => Array.matchLeft(pathToSegments(segment), {
    onEmpty: () => false,
    onNonEmpty: (head, tail) => head === segment && Array.isArrayEmpty(tail),
});
const warnIfNotSingleSegment = (name, segment) => Effect.sync(() => {
    if (import.meta.hot && !__isSingleSegment(segment)) {
        console.warn(`[foldkit] schemaSegment('${name}') encoded to '${segment}', which is not ` +
            'a single URL segment. Parsing re-splits the path on slashes and drops ' +
            'empty pieces, so this value will not round-trip. Encode to one ' +
            'non-empty, slash-free segment, or use rest for multi-segment values.');
    }
});
/**
 * Creates a parser that captures a URL segment and decodes it through an
 * Effect `Schema`, producing a named field of the schema's decoded type.
 *
 * Decodes the raw segment when parsing and encodes the value back when
 * printing, so branded ids, refined strings, and string-literal unions
 * round-trip through the route. The decoded type flows straight into the
 * route value, so a model carries `UserId` rather than a bare `string`.
 *
 * The schema's encoded form must be a single URL segment string. For shapes
 * that span multiple segments or live in the query string, use `rest` or
 * `query`.
 *
 * @example
 * ```ts
 * const UserId = Schema.String.pipe(Schema.brand('UserId'))
 * pipe(literal('users'), slash(schemaSegment('userId', UserId)), mapTo(UserRoute))
 * // parses /users/abc into { _tag: 'UserRoute', userId: UserId.make('abc') }
 * ```
 *
 * @param name - The field name the decoded value is captured under.
 * @param schema - A codec whose encoded form is a single URL segment string.
 */
export const schemaSegment = (name, schema) => {
    const decode = Schema.decodeUnknownEffect(schema);
    const encode = Schema.encodeEffect(schema);
    return {
        parse: segments => Array.matchLeft(segments, {
            onEmpty: () => Effect.fail(new ParseError({
                message: `Expected ${name}`,
                expected: name,
                actual: 'end of path',
                position: 0,
            })),
            onNonEmpty: (head, tail) => pipe(head, decode, Effect.mapError(error => new ParseError({
                message: `Invalid ${name}: ${error.message}`,
                expected: name,
                actual: head,
            })), Effect.map(value => [Record.singleton(name, value), tail])),
        }),
        print: (value, state) => pipe(value[name], encode, Effect.mapError(error => new ParseError({
            message: `Failed to encode ${name}: ${error.message}`,
        })), Effect.tap(segment => warnIfNotSingleSegment(name, segment)), Effect.map(segment => ({
            ...state,
            segments: [...state.segments, segment],
        }))),
    };
};
/**
 * A parser that matches the root path with no remaining segments.
 *
 * Succeeds only when the URL path is exactly `/`.
 */
export const root = {
    parse: segments => Array.matchLeft(segments, {
        onEmpty: () => Effect.succeed([{}, []]),
        onNonEmpty: (_, tail) => Effect.fail(new ParseError({
            message: 'Expected root path',
            expected: 'root path',
            actual: `${tail.length + 1} remaining segments`,
        })),
    }),
    print: (_, state) => Effect.succeed(state),
};
/**
 * Creates a parser that captures all remaining URL segments as a named
 * non-empty array field.
 *
 * Requires at least one remaining segment. A bare prefix like `/files`
 * does not match; give it its own route alongside the rest route.
 *
 * A rest route also matches every URL that a more specific route under
 * the same prefix accepts, so in `oneOf` the specific route must come
 * first.
 *
 * Nothing can follow `rest` in the path, so the result is a
 * `TerminalParser`. It can still be extended with `query`.
 *
 * @example
 * ```ts
 * pipe(literal('files'), slash(rest('path')))
 * // parses /files/documents/taxes/2024.pdf
 * // into { path: ['documents', 'taxes', '2024.pdf'] }
 * ```
 */
export const rest = (name) => {
    const parser = {
        parse: segments => Array.match(segments, {
            onEmpty: () => Effect.fail(new ParseError({
                message: `Expected remaining segments (${name})`,
                expected: `remaining segments (${name})`,
                actual: 'end of path',
                position: 0,
            })),
            onNonEmpty: remainingSegments => Effect.succeed([
                /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
                { [name]: remainingSegments },
                [],
            ]),
        }),
        print: (value, state) => Effect.succeed({
            ...state,
            segments: [...state.segments, ...value[name]],
        }),
    };
    return makeTerminalParser(parser);
};
const isNormalizedPath = (path) => String.isNonEmpty(path) && Array.join(pathToSegments(path), '/') === path;
/**
 * Creates a parser that captures all remaining URL segments as a single
 * named string field, preserving the slashes between them.
 *
 * Where `rest` yields a `NonEmptyArray` of segments, `restString` rejoins
 * the tail into one raw path string, so a value that itself contains both
 * slashes and dots, like a repository-relative file path
 * `documents/taxes/2024.pdf`, round-trips through the bidirectional router
 * as `{ path: string }` route data.
 *
 * Requires at least one remaining segment. A bare prefix like `/vault`
 * does not match; give it its own route alongside the restString route.
 *
 * A restString route also matches every URL that a more specific route under
 * the same prefix accepts, so in `oneOf` the specific route must come first.
 *
 * Printing requires a normalized path: non-empty, with no leading,
 * trailing, or repeated slashes. Any other value would build a URL that
 * parses back differently, so printing fails instead of building it.
 *
 * Nothing can follow `restString` in the path, so the result is a
 * `TerminalParser`. It can still be extended with `query`.
 *
 * @example
 * ```ts
 * pipe(literal('vault'), slash(restString('path')))
 * // parses /vault/a/b/c.md   into { path: 'a/b/c.md' }
 * // builds { path: 'a/b/c.md' } into /vault/a/b/c.md
 * ```
 */
export const restString = (name) => {
    const parser = {
        parse: segments => Array.match(segments, {
            onEmpty: () => Effect.fail(new ParseError({
                message: `Expected remaining path (${name})`,
                expected: `remaining path (${name})`,
                actual: 'end of path',
                position: 0,
            })),
            onNonEmpty: remainingSegments => Effect.succeed([
                Record.singleton(name, Array.join(remainingSegments, '/')),
                [],
            ]),
        }),
        print: (value, state) => {
            const path = value[name];
            if (isNormalizedPath(path)) {
                return Effect.succeed({
                    ...state,
                    segments: [...state.segments, path],
                });
            }
            else {
                return Effect.fail(new ParseError({
                    message: `Expected a normalized path for ${name}`,
                    expected: `non-empty path without leading, trailing, or repeated slashes (${name})`,
                    actual: String.isEmpty(path) ? 'empty string' : path,
                }));
            }
        },
    };
    return makeTerminalParser(parser);
};
const complete = ([value, remaining]) => Array.match(remaining, {
    onEmpty: () => Effect.succeed([value, remaining]),
    onNonEmpty: () => {
        const remainingSegments = Array.join(remaining, '/');
        return Effect.fail(new ParseError({
            message: `Unexpected remaining segments: ${remainingSegments}`,
            actual: remainingSegments,
        }));
    },
});
/**
 * Combines multiple parsers, trying each in order until one matches the
 * entire path.
 *
 * A parser only matches when it consumes every segment, so a route never
 * shadows a longer route that shares its prefix. When several parsers
 * fully match the same URL, the first one wins.
 *
 * Returns a `Parser` (parse-only) since the union of different route
 * shapes cannot provide a single unified print function.
 */
export const oneOf = (...parsers) => ({
    parse: (segments, search) => Array.matchLeft(parsers, {
        onEmpty: () => Effect.fail(new ParseError({
            message: `No parsers provided for path: /${Array.join(segments, '/')}`,
        })),
        onNonEmpty: () => Effect.firstSuccessOf(Array.map(parsers, parser => pipe(parser.parse(segments, search), Effect.flatMap(complete)))),
    }),
});
/**
 * Converts a `Biparser` into a `Router` by mapping parsed values to a
 * tagged type constructor.
 *
 * The resulting `Router` can both parse URLs into tagged route values and
 * build URLs from route payloads.
 *
 * @example
 * ```ts
 * pipe(literal('users'), slash(int('id')), mapTo(UserRoute))
 * ```
 */
export const mapTo = (appRouteConstructor) => {
    return (parser) => {
        const build = buildUrl(parser);
        const router = Object.assign(build, {
            parse: (segments, search) => pipe(parser.parse(segments, search), Effect.map(([value, remaining]) => {
                const result = appRouteConstructor.make.length === 0
                    ? appRouteConstructor.make()
                    : appRouteConstructor.make(value);
                return [result, remaining];
            })),
            build,
        });
        return router;
    };
};
/**
 * Composes two `Biparser`s sequentially, combining their parsed values.
 *
 * Cannot be used after a terminal parser (`query` or `rest`).
 * Composing with a terminal second parser yields a `TerminalParser`,
 * so terminality survives the composition.
 *
 * @example
 * ```ts
 * pipe(literal('users'), slash(int('id'))) // matches /users/42
 * ```
 */
export const slash = (parserB) => (parserA) => ({
    parse: (segments, search) => pipe(parserA.parse(segments, search), Effect.flatMap(([valueA, remainingA]) => pipe(parserB.parse(remainingA, search), Effect.map(([valueB, remainingB]) => [
        { ...valueA, ...valueB },
        remainingB,
    ])))),
    print: (value, state) => pipe(parserA.print(value, state), Effect.flatMap(newState => parserB.print(value, newState))),
});
/**
 * Adds query parameter parsing to a `Biparser` using an Effect `Schema`.
 *
 * Produces a `TerminalParser` that cannot be extended with `slash`,
 * since query parameters must appear at the end of a route definition.
 *
 * @example
 * ```ts
 * pipe(
 *   literal('search'),
 *   query(Schema.Struct({ q: Schema.String })),
 *   mapTo(SearchRoute),
 * )
 * ```
 *
 * @param schema - An Effect Schema describing the expected query parameters.
 */
export const query = (schema) => (parser) => {
    const queryParser = {
        parse: (segments, search) => pipe(parser.parse(segments, search), Effect.flatMap(([pathValue, remainingSegments]) => {
            const searchParams = new URLSearchParams(search ?? '');
            const queryRecord = Record.fromEntries(searchParams.entries());
            return pipe(queryRecord, Schema.decodeUnknownEffect(schema), Effect.mapError(error => new ParseError({
                message: `Query parameter validation failed: ${error.message}`,
                expected: 'valid query parameters',
                actual: search || 'empty',
            })), Effect.map(queryValue => 
            /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
            [{ ...pathValue, ...queryValue }, remainingSegments]));
        })),
        print: (value, state) => pipe(parser.print(value, state), Effect.flatMap(newState => pipe(Schema.encodeEffect(schema)(value), Effect.map(queryValue => {
            const newQueryParams = new URLSearchParams(newState.queryParams);
            pipe(queryValue, Record.toEntries, Array.forEach(([key, val]) => {
                if (Predicate.isNotNullish(val)) {
                    newQueryParams.set(key, val.toString());
                }
            }));
            return {
                ...newState,
                queryParams: newQueryParams,
            };
        }), Effect.mapError(error => new ParseError({
            message: `Query parameter encoding failed: ${error.message}`,
        }))))),
    };
    return makeTerminalParser(queryParser);
};
const parseUrl = (parser) => (url) => pipe(pathToSegments(url.pathname), segments => parser.parse(segments, Option.getOrUndefined(url.search)), Effect.flatMap(complete), Effect.map(([value]) => value));
/**
 * Parses a URL against a parser, falling back to a not-found route if no
 * parser matches.
 *
 * @param parser - The parser (typically from `oneOf`) to attempt.
 * @param notFoundRouteConstructor - Constructor called with `{ path }` when
 *   no route matches.
 */
export const parseUrlWithFallback = (parser, notFoundRouteConstructor) => (url) => pipe(url, parseUrl(parser), Effect.catch(() => Effect.succeed(notFoundRouteConstructor.make({ path: url.pathname }))), Effect.runSync);
const buildUrl = (parser) => (data) => {
    const initialState = {
        segments: [],
        queryParams: new URLSearchParams(),
    };
    return pipe(parser.print(data, initialState), Effect.map(state => {
        const path = '/' + Array.join(state.segments, '/');
        const query = state.queryParams.toString();
        return query ? `${path}?${query}` : path;
    }), Effect.runSync);
};
