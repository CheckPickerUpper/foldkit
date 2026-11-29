import { Effect, Schema } from 'effect';
import * as Command from '../../command/index.js';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
// MODEL
export const SaveStatus = Schema.Literals(['Editing', 'Saving', 'Saved']);
export const Model = Schema.Struct({
    revision: Schema.Number,
    status: SaveStatus,
});
// MESSAGE
export const Message = defineMessageUnion({
    ClickedSaveDraft: {},
    SucceededSaveDraft: { revision: Schema.Number },
});
// COMMAND
export const SaveDraftArgs = Schema.Struct({ revision: Schema.Number });
export const SaveDraft = Command.define('SaveDraft', {
    args: SaveDraftArgs.fields,
    messages: [Message.SucceededSaveDraft],
    interrupt: true,
    execute: ({ revision }) => Effect.as(Effect.never, Message.SucceededSaveDraft({ revision })),
});
// INIT
export const initialModel = { revision: 0, status: 'Editing' };
// UPDATE
export const update = (model, message) => Message.match(message, {
    ClickedSaveDraft: () => ({
        model: modifyFields(model, { status: () => 'Saving' }),
        commands: [SaveDraft({ revision: model.revision })],
    }),
    SucceededSaveDraft: () => ({
        model: modifyFields(model, { status: () => 'Saved' }),
    }),
});
// VIEW
export const view = (model, h) => {
    const body = h.div([], [
        h.button([h.OnClick(Message.ClickedSaveDraft())], ['Save draft']),
        h.span([], [`draft: ${model.status}`]),
    ]);
    return { title: 'Drafts', body };
};
