import { Array, Effect, Function, HashMap, Number, Option, Order, Predicate, Record, Schema, pipe, } from 'effect';
import * as AsyncData from '../../asyncData/index.js';
import * as Command from '../../command/index.js';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
import * as Update from '../../update/index.js';
import { applyTransition, isParentFieldConfig, liftChildFold, parentFieldToLens, runExecute, } from './internal.js';
const canonicalizeJsonEntry = ([key, value]) => [key, canonicalizeJson(value)];
const jsonEntryOrder = Order.mapInput(Order.String, ([key]) => key);
const isJsonObject = (value) => Predicate.isObject(value) && !globalThis.Array.isArray(value);
const canonicalizeJson = (value) => {
    if (globalThis.Array.isArray(value)) {
        return Array.map(value, canonicalizeJson);
    }
    if (isJsonObject(value)) {
        return pipe(value, Record.toEntries, Array.sort(jsonEntryOrder), Array.map(canonicalizeJsonEntry), Record.fromEntries);
    }
    return value;
};
const encodeJsonString = Schema.encodeUnknownSync(Schema.fromJsonString(Schema.Json));
const encodeKey = (schema) => {
    const encodeJson = Schema.encodeUnknownSync(Schema.toCodecJson(schema));
    return (value) => encodeJsonString(canonicalizeJson(encodeJson(value)));
};
const makeKeyedQueryMessage = (data, error, Args) => defineMessageUnion({
    CompletedFetch: {
        args: Args,
        generation: Schema.Number,
        result: Schema.Result(data, error),
    },
});
/** Builds the Model Schema for a KeyedQuery. */
export const makeKeyedQueryModel = (data, error, Args) => {
    const asyncData = AsyncData.Schema(data, error);
    return Schema.Struct({
        generation: Schema.Number,
        entries: Schema.HashMap(Schema.String, Schema.Struct({
            args: Args,
            data: asyncData.schema,
            generation: Schema.Number,
        })),
    });
};
export function defineKeyedQuery(config) {
    const asyncData = AsyncData.Schema(config.data, config.error);
    const Args = Schema.Struct(config.args);
    if (Array.isArrayEmpty(Record.keys(config.args))) {
        throw new Error(`Query.define("${config.name}"): keyed args must include at least one field`);
    }
    const argsToKey = config.toKey ?? encodeKey(Args);
    const Message = makeKeyedQueryMessage(config.data, config.error, Args);
    const Fetch = Command.define(`Fetch${config.name}`, {
        args: { args: Args, generation: Schema.Number },
        messages: [Message.CompletedFetch],
        execute: ({ args, generation }) => pipe(config.execute(args), Effect.result, Effect.map((result) => 
        // NOTE: CompletedFetch's constructor input view rejects args that are already the decoded Type.
        ({
            _tag: 'CompletedFetch',
            args,
            generation,
            result,
        }))),
    });
    const Model = makeKeyedQueryModel(config.data, config.error, Args);
    const store = {
        read: (model, args) => AsyncData.fromOptionOrIdle(Option.map(HashMap.get(model.entries, argsToKey(args)), entry => entry.data)),
        start: (model, args, data) => {
            const nextGeneration = Number.increment(model.generation);
            return {
                model: modifyFields(model, {
                    entries: HashMap.set(argsToKey(args), {
                        args,
                        data,
                        generation: nextGeneration,
                    }),
                    generation: () => nextGeneration,
                }),
                generation: nextGeneration,
            };
        },
        fetch: (args, generation) => Fetch({ args, generation }),
    };
    const init = () => Model.make({ entries: HashMap.empty(), generation: 0 });
    const reset = (model) => ({
        model: modifyFields(model, { entries: () => HashMap.empty() }),
    });
    const read = (model, args) => store.read(model, args);
    const liftTransition = (transition) => Function.dual(2, (model, args) => applyTransition(store, model, args, transition));
    const revalidate = liftTransition(AsyncData.revalidate);
    const revalidateOrLoad = liftTransition(AsyncData.revalidateOrLoad);
    const loadIfMissing = liftTransition(AsyncData.loadIfMissing);
    const update = (model, message) => Message.match(message, {
        CompletedFetch({ args, generation, result }) {
            const key = argsToKey(args);
            const maybeEntry = HashMap.get(model.entries, key);
            if (Option.isNone(maybeEntry)) {
                return { model };
            }
            const entry = maybeEntry.value;
            if (!AsyncData.isPending(entry.data) ||
                generation !== entry.generation) {
                return { model };
            }
            return {
                model: modifyFields(model, {
                    entries: HashMap.set(key, modifyFields(entry, {
                        data: () => AsyncData.settle(entry.data, result),
                    })),
                }),
            };
        },
    });
    const liftFromLens = (lens) => ({
        fold: Update.foldChild({ update, ...lens }),
        reset: Update.foldChildStep({
            update: reset,
            ...lens,
        }),
        revalidate: liftChildFold(revalidate, lens),
        revalidateOrLoad: liftChildFold(revalidateOrLoad, lens),
        loadIfMissing: liftChildFold(loadIfMissing, lens),
    });
    function lift(config) {
        if (isParentFieldConfig(config)) {
            return liftFromLens(parentFieldToLens(config));
        }
        return liftFromLens(config);
    }
    const run = (args) => runExecute(config.execute(args));
    return {
        Model,
        Message,
        Fetch,
        init,
        reset,
        read,
        update,
        revalidate,
        revalidateOrLoad,
        loadIfMissing,
        lift,
        run,
    };
}
