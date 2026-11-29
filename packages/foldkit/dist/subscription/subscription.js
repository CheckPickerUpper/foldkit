import { Array, Function, Option, Predicate, Record, Schema, Stream, pipe, } from 'effect';
/**
 * Declares a Subscriptions record. The Model, Message, and optional Services
 * generics are provided up front; the entries record follows, built from
 * calls to the `entry` builder passed into the inner function.
 *
 * Reach for `Subscription.aggregate` to combine multiple records, and
 * `Subscription.lift` to translate a child Submodel's record into a parent
 * context.
 *
 * @example
 * ```ts
 * Subscription.make<Model, Message>()(entry => ({
 *   tick: entry(
 *     { isRunning: Schema.Boolean },
 *     {
 *       modelToDependencies: model => ({ isRunning: model.isRunning }),
 *       dependenciesToStream: ({ isRunning }) =>
 *         Stream.when(..., Effect.sync(() => isRunning)),
 *     },
 *   ),
 * }))
 * ```
 */
export const make = () => (build) => {
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    const entryBuilder = ((fields, callbacks) => ({
        dependenciesSchema: Schema.Struct(fields),
        ...callbacks,
    }));
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    return build(entryBuilder);
};
const mergeSubscriptions = (records) => {
    const result = {};
    for (const record of records) {
        for (const key of Object.keys(record)) {
            if (Object.hasOwn(result, key)) {
                throw new Error(`Subscription.aggregate: duplicate key "${key}" across records`);
            }
            Object.defineProperty(result, key, {
                configurable: true,
                enumerable: true,
                value: record[key],
                writable: true,
            });
        }
    }
    return result;
};
/**
 * Combines multiple Subscriptions records into one. Throws on duplicate
 * keys so a misconfigured aggregate fails loudly at startup rather than
 * silently overriding.
 *
 * Pass the records directly and the Model, Message, and Services are read
 * off them. The Model of the first record with a Model dependency is the one
 * every later record is checked against, so a record from another Model
 * universe fails at its own argument position. Message and Services widen to
 * the union across all records, which is what lets a record that needs an
 * Effect service sit beside records that need none.
 *
 * The result keeps each record's keys and each entry's exact dependency type,
 * schema, and `keepAliveEquivalence` variant, so a lifted entry's
 * {@link GatedDependencies} survives aggregation.
 *
 * The curried form remains available for a record that has to be typed before
 * its entries exist, such as a value annotated as
 * `Subscriptions<Model, Message>` at a module boundary. It erases keys and
 * per-entry dependency types, so reach for it only when the explicit contract
 * is the point.
 *
 * @example
 * ```ts
 * const subscriptions = Subscription.aggregate(
 *   homeSubscriptions,
 *   roomSubscriptions,
 * )
 * ```
 *
 * @example Curried, when the record is typed before its entries exist:
 * ```ts
 * export const subscriptions: Subscription.Subscriptions<Model, Message> =
 *   Subscription.aggregate<Model, Message>()(...records)
 * ```
 */
export const aggregate = ((...records) => {
    return Array.match(records, {
        onEmpty: () => (...curriedRecords) => mergeSubscriptions(curriedRecords),
        onNonEmpty: mergeSubscriptions,
    });
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
});
/**
 * Wraps a Stream as a Subscription entry with no dependencies on its own
 * Model. Local Model changes do not restart the Stream. A parent can still
 * gate the entry when lifting it, so the Stream starts and stops with that
 * parent condition. Use for work such as system theme listeners, viewport
 * width observers, or route-independent timers.
 *
 * Returns an entry shape, not a branded Subscription. Pass it into `make`
 * as an entry value.
 */
export const persistentEntry = (stream) => ({
    dependenciesSchema: Schema.Struct({}),
    modelToDependencies: () => ({}),
    dependenciesToStream: () => stream,
});
const toEntryWhen = (when, key) => {
    if (when === undefined) {
        return Function.constTrue;
    }
    else if (typeof when === 'function') {
        return when;
    }
    else {
        return pipe(Record.get(when, key), Option.flatMap(Option.fromNullishOr), Option.getOrElse(() => Function.constTrue));
    }
};
const readOncePerParentModel = (read) => {
    const childModelsByParentModel = new WeakMap();
    return parentModel => {
        if (Predicate.isObjectKeyword(parentModel)) {
            return pipe(childModelsByParentModel.get(parentModel), Option.fromNullishOr, Option.getOrElse(() => {
                const maybeChildModel = read(parentModel);
                childModelsByParentModel.set(parentModel, maybeChildModel);
                return maybeChildModel;
            }));
        }
        else {
            return read(parentModel);
        }
    };
};
const toParentStream = (config, stream) => Stream.map(stream, config.toParentMessage);
const toLiftedEntry = (subscription, config, when) => {
    const dependenciesSchema = Schema.Struct({
        maybeDependencies: Schema.Option(subscription.dependenciesSchema),
    });
    const modelToDependencies = (parentModel) => ({
        maybeDependencies: pipe(parentModel, Option.liftPredicate(when), Option.flatMap(config.read), Option.map(subscription.modelToDependencies)),
    });
    if (subscription.keepAliveEquivalence !== undefined) {
        const maybeKeepAliveEquivalence = Option.makeEquivalence(subscription.keepAliveEquivalence);
        return {
            dependenciesSchema,
            modelToDependencies,
            keepAliveEquivalence: (left, right) => maybeKeepAliveEquivalence(left.maybeDependencies, right.maybeDependencies),
            dependenciesToStream: (gatedDependencies, readGatedDependencies) => Option.match(gatedDependencies.maybeDependencies, {
                onNone: () => Stream.empty,
                onSome: dependencies => toParentStream(config, subscription.dependenciesToStream(dependencies, () => Option.getOrElse(readGatedDependencies().maybeDependencies, () => dependencies))),
            }),
        };
    }
    return {
        dependenciesSchema,
        modelToDependencies,
        dependenciesToStream: (gatedDependencies) => Option.match(gatedDependencies.maybeDependencies, {
            onNone: () => Stream.empty,
            onSome: dependencies => toParentStream(config, subscription.dependenciesToStream(dependencies)),
        }),
    };
};
/**
 * Lifts child Subscriptions into a parent's Model and Message context.
 * `read` returns `Some(childModel)` while the child exists and `None` while
 * it is absent, matching `Update.foldChild` and `ManagedResource.lift`.
 * An absent child tears down every entry's Stream without reading the
 * child's dependencies. Use `Option.some` for a child that is always present.
 *
 * The optional `when` adds conditions from the parent Model. One predicate
 * gates every entry; an {@link EntryGates} map adds a gate only to its named
 * entries. An entry runs only while its gate is open and `read` returns
 * `Some`. A closed gate skips `read` as well as the child's dependency
 * projection. Entries omitted from a gate map still stop when the child
 * is absent.
 *
 * Entries that read the same parent Model object or function share one
 * `read` result. Primitive parent Models are read separately for each entry.
 * Keep `read` a pure projection of the parent Model. A slow `read` is reported
 * as slow dependencies under the key of whichever entry reads that Model
 * first.
 *
 * Every lifted entry wraps its dependencies in {@link GatedDependencies}.
 * The child's dependency Schema, service requirements, and
 * `keepAliveEquivalence` are preserved inside that wrapper. A running child
 * Stream's `readDependencies` receives current child dependencies while
 * active, with its starting dependencies as a fallback during teardown.
 *
 * @example
 * ```ts
 * const homeSubscriptions = Subscription.lift(Home.subscriptions)<
 *   Model,
 *   Message
 * >({
 *   read: model => model.maybeHome,
 *   toParentMessage: message => Message.GotHomeMessage({ message }),
 * })
 *
 * const roomSubscriptions = Subscription.lift(Room.subscriptions)<
 *   Model,
 *   Message
 * >({
 *   read: model => Option.some(model.room),
 *   toParentMessage: message => Message.GotRoomMessage({ message }),
 *   when: { roomKeyboard: ({ route }) => route._tag === 'Room' },
 * })
 * ```
 */
export const lift = (subscriptions) => (config) => {
    const sharedConfig = {
        ...config,
        read: readOncePerParentModel(config.read),
    };
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    return Record.map(subscriptions, (subscription, key) => toLiftedEntry(subscription, sharedConfig, toEntryWhen(config.when, key)));
};
