import { Array, Cause, Match, Schema, SchemaAST } from 'effect';
const assignPlainProperty = (output, name, value) => {
    if (name === '__proto__') {
        Object.defineProperty(output, name, {
            value,
            writable: true,
            enumerable: true,
            configurable: true,
        });
    }
    else {
        output[name] = value;
    }
};
const runConstructorOperation = (operation) => {
    try {
        return operation();
    }
    catch (error) {
        throw new Error('Constructor adapter can only throw schema issues', {
            cause: Cause.die(error),
        });
    }
};
const isDirectlyCopyable = (ast) => {
    if (ast.checks !== undefined ||
        ast.encoding !== undefined ||
        ast.context !== undefined) {
        return false;
    }
    return Match.value(ast).pipe(Match.withReturnType(), Match.tagsExhaustive({
        Declaration: () => false,
        Null: () => true,
        Undefined: () => true,
        Void: () => true,
        Never: () => true,
        Unknown: () => true,
        Any: () => true,
        String: () => true,
        Number: () => true,
        Boolean: () => true,
        BigInt: () => true,
        Symbol: () => true,
        Literal: () => true,
        UniqueSymbol: () => true,
        ObjectKeyword: () => true,
        Enum: () => true,
        TemplateLiteral: ({ parts }) => parts.every(isDirectlyCopyable),
        Arrays: () => false,
        Objects: () => false,
        Union: ({ options, types }) => options?.mode !== 'oneOf' && types.every(isDirectlyCopyable),
        Suspend: () => false,
    }));
};
const getDirectPropertyNames = (propertySignatures) => {
    const names = [];
    for (const { name, type } of propertySignatures) {
        if (name !== '_tag' && !isDirectlyCopyable(SchemaAST.toType(type))) {
            return undefined;
        }
        names.push(name);
    }
    return names;
};
const makeCallable = (tag, fields) => {
    const schema = Schema.TaggedStruct(tag, fields);
    const propertyNames = Object.hasOwn(fields, '_tag')
        ? undefined
        : getDirectPropertyNames(schema.ast.propertySignatures);
    const make = (value) => schema.make(
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    (value ?? {}));
    const construct = propertyNames !== undefined
        ? (value) => {
            /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
            const input = (value ?? {});
            if (Object(input) !== input) {
                return make(value);
            }
            const output = {};
            for (const name of propertyNames) {
                const inputValue = runConstructorOperation(() => {
                    const hasProperty = name === '__proto__'
                        ? Object.hasOwn(input, name)
                        : Reflect.has(input, name);
                    return hasProperty ? input[name] : undefined;
                });
                if (name === '_tag') {
                    if (inputValue !== undefined && inputValue !== tag) {
                        return make(value);
                    }
                    runConstructorOperation(() => assignPlainProperty(output, name, tag));
                }
                else {
                    runConstructorOperation(() => assignPlainProperty(output, name, inputValue));
                }
            }
            return output;
        }
        : make;
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    return new Proxy(function () { }, {
        apply(_target, _thisArg, argumentsList) {
            return construct(argumentsList[0]);
        },
        get(_target, property) {
            return Reflect.get(schema, property);
        },
        has(_target, property) {
            return Reflect.has(schema, property);
        },
        getPrototypeOf() {
            return Reflect.getPrototypeOf(schema);
        },
    });
};
const reservedUnionPropertyNames = new Set(['members', 'subset']);
const taggedUnionTypeOnlyPropertyNames = new Set([
    'Rebuild',
    '~type.parameters',
    'Type',
    'Encoded',
    'DecodingServices',
    'EncodingServices',
    '~type.make.in',
    '~type.make',
    '~type.constructor.default',
    'Iso',
    '~type.mutability',
    '~type.optionality',
    '~encoded.mutability',
    '~encoded.optionality',
]);
const defineUnion = (variantLabel, casesByTag) => {
    const union = Schema.TaggedUnion(casesByTag);
    const conflictingNames = Array.filter(Object.keys(casesByTag), name => Reflect.has(union, name) ||
        taggedUnionTypeOnlyPropertyNames.has(name) ||
        reservedUnionPropertyNames.has(name));
    if (Array.isArrayNonEmpty(conflictingNames)) {
        throw new Error(`${variantLabel} names conflict with union properties: ${conflictingNames.join(', ')}`);
    }
    const callables = {};
    for (const [tag, fields] of Object.entries(casesByTag)) {
        callables[tag] = makeCallable(tag, fields);
    }
    const subset = (tags) => {
        const members = [];
        for (const tag of tags) {
            const member = callables[tag];
            if (!Object.hasOwn(callables, tag) || member === undefined) {
                throw new Error(`Union subset contains an unknown variant: ${tag}`);
            }
            members.push(member);
        }
        return Schema.Union(members);
    };
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    return Object.assign(union, callables, {
        // NOTE: Schema.TaggedUnion does not expose the member list that Schema.Union
        // does. Machine.define uses that list to enumerate the state tags.
        members: Object.values(callables),
        subset,
    });
};
/**
 * Declares every Message variant in one object. Each key is a tag, and its
 * value lists that Message's fields.
 *
 * The result is both a Schema and a namespace. Construct a Message with a
 * variant such as `Message.ClickedReset()`, and handle every variant with
 * `Message.match`. Each constructor is also a Schema, so it can appear in a
 * `Command.define` `messages` list.
 *
 * Message unions intentionally expose only constructors and exhaustive
 * `match`. Use Effect `Match` when only some tags need handling or several tags
 * share one handler.
 *
 * Declare a Submodel's OutMessages in their own `defineMessageUnion`. Messages
 * are facts the Submodel handles; OutMessages are facts it reports to its
 * parent. Keep the two unions separate even when two variants carry the same
 * fields.
 *
 * A tag cannot use a name already owned by the union, such as `make`, `match`,
 * `matchOrElse`, `cases`, `ast`, `members`, or `subset`. TypeScript rejects
 * these names, and untyped calls throw an error.
 *
 * @example
 * ```typescript
 * export const Message = defineMessageUnion({
 *   ClickedReset: {},
 *   ChangedCount: { count: Schema.Number },
 * })
 * export type Message = typeof Message.Type
 *
 * Message.ClickedReset() // { _tag: 'ClickedReset' }
 * Message.ChangedCount({ count: 1 }) // { _tag: 'ChangedCount', count: 1 }
 * ```
 */
export function defineMessageUnion(casesByTag) {
    return defineUnion('Message variant', casesByTag);
}
/**
 * Declares every variant of a domain union in one object. Use it for Model
 * states, submission results, filter modes, and other unions that are not
 * Messages or Routes.
 *
 * The result is both a Schema and a namespace. It provides:
 *
 * - One callable Schema constructor per variant.
 * - `match` for exhaustive handling.
 * - `matchOrElse` for selected variants with a fallback for the rest.
 * - `guards` and `isAnyOf` for variant checks.
 * - `subset` for a Schema that accepts only the named variants.
 * - `members` for APIs such as `Machine.define` that enumerate the union.
 *
 * Use `taggedStruct` when the variants cannot be declared together. Recursive
 * unions and standalone tagged structs are the common cases.
 *
 * A tag cannot use a name already owned by the union, such as `make`, `match`,
 * `matchOrElse`, `cases`, `ast`, `members`, or `subset`. TypeScript rejects
 * these names, and untyped calls throw an error.
 *
 * @example
 * ```typescript
 * export const Submission = defineTaggedUnion({
 *   NotSubmitted: {},
 *   Submitting: {},
 *   Succeeded: {},
 *   Failed: { error: Schema.String },
 * })
 * export type Submission = typeof Submission.Type
 *
 * Submission.NotSubmitted() // { _tag: 'NotSubmitted' }
 * Submission.Failed({ error: 'timeout' })
 * ```
 */
export function defineTaggedUnion(casesByTag) {
    return defineUnion('Variant', casesByTag);
}
/**
 * Declares every application Route in one object. Each key is a tag, and its
 * value lists the fields parsed from the URL.
 *
 * The result is both a Schema and the `AppRoute` namespace. Each variant is a
 * callable Schema, so `AppRoute.Person` works with `mapTo` and
 * `parseUrlWithFallback`, while `AppRoute.Person({ personId: 42 })` constructs
 * a value.
 *
 * Use `match` to handle every Route, `matchOrElse` to handle selected Routes
 * with a fallback, `guards` or `isAnyOf` to check selected tags, and `subset`
 * when another Schema accepts only some Routes. A subset includes only the
 * tags named in the call. Adding a Route to `AppRoute` does not change an
 * existing subset.
 *
 * Routers remain separate. A Route is the parsed value; a Router describes the
 * URL that produces it.
 *
 * A tag cannot use a name already owned by the union, such as `make`, `match`,
 * `matchOrElse`, `cases`, `ast`, `members`, or `subset`. TypeScript rejects
 * these names, and untyped calls throw an error.
 *
 * @example
 * ```typescript
 * export const AppRoute = defineRouteUnion({
 *   Home: {},
 *   Person: { personId: Schema.Number },
 *   NotFound: { path: Schema.String },
 * })
 * export type AppRoute = typeof AppRoute.Type
 *
 * export const homeRouter = pipe(root, mapTo(AppRoute.Home))
 * export const personRouter = pipe(
 *   literal('people'),
 *   slash(int('personId')),
 *   mapTo(AppRoute.Person),
 * )
 *
 * export const urlToAppRoute = parseUrlWithFallback(
 *   oneOf(personRouter, homeRouter),
 *   AppRoute.NotFound,
 * )
 * ```
 */
export function defineRouteUnion(casesByTag) {
    return defineUnion('Route variant', casesByTag);
}
export function taggedStruct(tag, fields = {}) {
    return makeCallable(tag, fields);
}
