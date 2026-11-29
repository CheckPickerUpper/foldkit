import { Option, Schema } from 'effect';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
// MODEL
export const Model = Schema.Struct({
    body: Schema.String,
});
// MESSAGE
export const Message = defineMessageUnion({
    UpdatedBody: { value: Schema.String },
    InsertedText: { value: Schema.String },
});
// INIT
export const initialModel = {
    body: '',
};
// UPDATE
export const update = (model, message) => Message.match(message, {
    UpdatedBody: ({ value }) => ({
        model: modifyFields(model, { body: () => value }),
    }),
    InsertedText: ({ value }) => ({
        model: modifyFields(model, { body: body => body + value }),
    }),
});
// VIEW
export const view = (model, h) => {
    return h.div([h.Id('app')], [
        h.div([
            h.DataAttribute('testid', 'editor'),
            h.Contenteditable('true'),
            h.Role('textbox'),
            h.OnInput(value => Message.UpdatedBody({ value })),
            h.OnBeforeInputPreventDefault((inputType, data) => inputType === 'insertText'
                ? Option.map(data, value => Message.InsertedText({ value }))
                : Option.none()),
        ], [model.body]),
    ]);
};
