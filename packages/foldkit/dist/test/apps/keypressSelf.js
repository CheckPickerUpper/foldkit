import { Schema } from 'effect';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
// MODEL
export const Model = Schema.Struct({
    lastKey: Schema.String,
});
// MESSAGE
export const Message = defineMessageUnion({
    PressedSelfKey: { key: Schema.String },
});
// INIT
export const initialModel = {
    lastKey: '',
};
// UPDATE
export const update = (model, message) => Message.match(message, {
    PressedSelfKey: ({ key }) => ({
        model: modifyFields(model, { lastKey: () => key }),
    }),
});
// VIEW
export const view = (model, h) => {
    return h.div([
        h.Id('key-app'),
        h.Role('application'),
        h.AriaLabel('Self key press area'),
        h.OnKeyDownSelf(key => Message.PressedSelfKey({ key })),
    ], [h.span([h.AriaLabel('Last key')], [model.lastKey])]);
};
