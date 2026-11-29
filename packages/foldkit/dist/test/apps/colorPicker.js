import { Schema } from 'effect';
import * as CustomElement from '../../customElement/index.js';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
// CUSTOM ELEMENT
export const hexColorPicker = CustomElement.define({
    tag: 'hex-color-picker',
    properties: {
        color: Schema.String,
    },
    events: {
        'color-changed': Schema.Struct({ value: Schema.String }),
    },
});
// MODEL
export const Model = Schema.Struct({ color: Schema.String });
// MESSAGE
export const Message = defineMessageUnion({
    ChangedColor: { value: Schema.String },
});
// INIT
export const initialModel = Model.make({ color: '#000000' });
// UPDATE
export const update = (model, message) => Message.match(message, {
    ChangedColor: ({ value }) => ({
        model: modifyFields(model, { color: () => value }),
    }),
});
// VIEW
export const view = (model, h) => {
    const picker = hexColorPicker.withMessage(h);
    return h.div([], [
        picker([
            picker.Color(model.color),
            picker.OnColorChanged(detail => Message.ChangedColor({ value: detail.value })),
        ], []),
        h.span([h.Role('status')], [model.color]),
    ]);
};
export const viewWithoutHandler = (model, h) => {
    const picker = hexColorPicker.withMessage(h);
    return h.div([], [
        picker([picker.Color(model.color)], []),
        h.span([h.Role('status')], [model.color]),
    ]);
};
