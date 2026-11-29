import { Effect, Number, Schema, pipe } from 'effect';
import * as AsyncData from '../../asyncData/index.js';
import * as Command from '../../command/index.js';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
import * as Update from '../../update/index.js';
import { applyTransition, isParentFieldConfig, parentFieldToLens, runExecute, } from './internal.js';
const makeQueryMessage = (data, error) => defineMessageUnion({
    CompletedFetch: {
        generation: Schema.Number,
        result: Schema.Result(data, error),
    },
});
/** Builds the Model Schema for a Query. */
export const makeQueryModel = (data, error) => Schema.Struct({
    data: AsyncData.Schema(data, error).schema,
    generation: Schema.Number,
});
export function defineQuery(config) {
    const Model = makeQueryModel(config.data, config.error);
    const Message = makeQueryMessage(config.data, config.error);
    const Fetch = Command.define(`Fetch${config.name}`, {
        args: { generation: Schema.Number },
        messages: [Message.CompletedFetch],
        execute: ({ generation }) => pipe(config.execute, Effect.result, Effect.map(result => Message.CompletedFetch({ generation, result }))),
    });
    const store = {
        read: model => model.data,
        start: (model, _args, data) => {
            const nextGeneration = Number.increment(model.generation);
            return {
                model: modifyFields(model, {
                    data: () => data,
                    generation: () => nextGeneration,
                }),
                generation: nextGeneration,
            };
        },
        fetch: (_args, generation) => Fetch({ generation }),
    };
    const init = () => Model.make({ data: AsyncData.Idle(), generation: 0 });
    const reset = (model) => ({
        model: modifyFields(model, { data: () => AsyncData.Idle() }),
    });
    const read = (model) => model.data;
    const revalidate = (model) => applyTransition(store, model, undefined, AsyncData.revalidate);
    const revalidateOrLoad = (model) => applyTransition(store, model, undefined, AsyncData.revalidateOrLoad);
    const loadIfMissing = (model) => applyTransition(store, model, undefined, AsyncData.loadIfMissing);
    const update = (model, message) => Message.match(message, {
        CompletedFetch({ generation, result }) {
            const data = read(model);
            if (!AsyncData.isPending(data) || generation !== model.generation) {
                return { model };
            }
            return {
                model: modifyFields(model, {
                    data: () => AsyncData.settle(data, result),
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
        revalidate: Update.foldChildStep({
            update: revalidate,
            ...lens,
        }),
        revalidateOrLoad: Update.foldChildStep({
            update: revalidateOrLoad,
            ...lens,
        }),
        loadIfMissing: Update.foldChildStep({
            update: loadIfMissing,
            ...lens,
        }),
    });
    function lift(config) {
        if (isParentFieldConfig(config)) {
            return liftFromLens(parentFieldToLens(config));
        }
        return liftFromLens(config);
    }
    const run = runExecute(config.execute);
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
