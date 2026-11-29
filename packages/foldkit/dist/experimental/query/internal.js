import { Effect, Option, Predicate, pipe } from 'effect';
import * as AsyncData from '../../asyncData/index.js';
import * as Update from '../../update/index.js';
export const isParentFieldConfig = (config) => Predicate.hasProperty(config, 'parentField');
const setField = (model, field, value) => ({ ...model, [field]: value });
export const parentFieldToLens = (config) => ({
    read: (model) => Option.some(model[config.parentField]),
    write: (model, nextChild) => setField(model, config.parentField, nextChild),
    toParentMessage: config.toParentMessage,
});
export const liftChildFold = (childFold, lens) => Update.foldChild({
    update: (childModel, input) => childFold(childModel, input),
    ...lens,
});
export const applyTransition = (store, model, args, transition) => Option.match(transition(store.read(model, args)), {
    onNone: () => ({ model }),
    onSome: nextData => {
        const queryStart = store.start(model, args, nextData);
        return {
            model: queryStart.model,
            commands: [store.fetch(args, queryStart.generation)],
        };
    },
});
export const runExecute = (execute) => pipe(execute, Effect.result, Effect.map(result => AsyncData.settle(AsyncData.Loading(), result)));
