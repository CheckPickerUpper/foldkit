import { Schema } from 'effect';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
// MODEL
export const Model = Schema.Struct({
    lastKey: Schema.String,
    isShifted: Schema.Boolean,
});
// MESSAGE
export const Message = defineMessageUnion({
    PressedKey: { key: Schema.String },
    PressedShiftKey: { key: Schema.String },
});
// INIT
export const initialModel = {
    lastKey: '',
    isShifted: false,
};
// UPDATE
export const update = (model, message) => Message.match(message, {
    PressedKey: ({ key }) => ({
        model: modifyFields(model, {
            lastKey: () => key,
            isShifted: () => false,
        }),
    }),
    PressedShiftKey: ({ key }) => ({
        model: modifyFields(model, {
            lastKey: () => key,
            isShifted: () => true,
        }),
    }),
});
// VIEW
export const view = (model, h) => {
    return h.div([
        h.Id('key-app'),
        h.Role('application'),
        h.AriaLabel('Key press area'),
        h.OnKeyDown((key, modifiers) => modifiers.shiftKey
            ? Message.PressedShiftKey({ key })
            : Message.PressedKey({ key })),
    ], [
        h.span([h.Class('last-key'), h.AriaLabel('Last key')], [model.lastKey]),
        h.span([h.Class('shifted'), h.AriaLabel('Shift pressed')], [model.isShifted ? 'true' : 'false']),
    ]);
};
