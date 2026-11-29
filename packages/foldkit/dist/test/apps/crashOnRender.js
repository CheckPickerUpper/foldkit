import { Array, Effect, Schema } from 'effect';
import * as Command from '../../command/index.js';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
// MODEL
export const RawSource = Schema.Struct({
    kind: Schema.Literal('Book'),
    id: Schema.String,
});
// NOTE: the strict counterpart of RawSource, requiring a non-empty id.
// Constructing one (or a SelectedSource Message carrying one) from an empty id
// throws at construction time, which is what drives the render and update crash.
export const Source = Schema.Struct({
    kind: Schema.Literal('Book'),
    id: Schema.String.check(Schema.isNonEmpty()),
});
export const Model = Schema.Struct({
    sources: Schema.Array(RawSource),
});
// MESSAGE
export const Message = defineMessageUnion({
    ClickedReload: {},
    CompletedReloadSources: { sources: Schema.Array(RawSource) },
    SelectedSource: { source: Source },
    SubmittedNewSourceId: { id: Schema.String },
});
// COMMAND
// NOTE: the malformed entry (empty id) sits inertly as a RawSource until the
// view rebuilds its SelectedSource handler, which constructs a Source and throws.
export const reloadedSources = [
    { kind: 'Book', id: '1' },
    { kind: 'Book', id: '' },
];
export const ReloadSources = Command.define('ReloadSources', {
    messages: [Message.CompletedReloadSources],
    execute: Effect.succeed(Message.CompletedReloadSources({ sources: reloadedSources })),
});
// INIT
export const validSources = [
    { kind: 'Book', id: '1' },
];
export const malformedSources = [
    { kind: 'Book', id: '' },
];
export const initialModel = { sources: validSources };
// UPDATE
export const update = (model, message) => Message.match(message, {
    ClickedReload: () => ({ model, commands: [ReloadSources()] }),
    CompletedReloadSources: ({ sources }) => ({
        model: modifyFields(model, { sources: () => sources }),
    }),
    SelectedSource: () => ({ model }),
    SubmittedNewSourceId: ({ id }) => {
        const source = Source.make({ kind: 'Book', id });
        return { model: modifyFields(model, { sources: Array.append(source) }) };
    },
});
// VIEW
export const view = (model, h) => {
    const body = h.div([], [
        h.button([h.OnClick(Message.ClickedReload()), h.Role('button')], ['Reload']),
        h.button([h.OnClick(Message.SubmittedNewSourceId({ id: '' })), h.Role('button')], ['Add source']),
        h.ul([h.Role('list')], Array.map(model.sources, source => h.keyed('li')(source.id, [], [
            h.button([
                h.OnClick(Message.SelectedSource({ source })),
                h.Role('button'),
            ], [`Select ${source.id}`]),
        ]))),
    ]);
    return { title: 'Sources', body };
};
