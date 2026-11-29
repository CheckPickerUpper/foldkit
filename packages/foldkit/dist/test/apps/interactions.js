import { Number, Schema } from 'effect';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
// MODEL
export const Model = Schema.Struct({
    clicks: Schema.Number,
    doubleClicks: Schema.Number,
    hovered: Schema.Boolean,
    focused: Schema.Boolean,
    changed: Schema.String,
});
// MESSAGE
export const Message = defineMessageUnion({
    ClickedButton: {},
    DoubleClickedButton: {},
    HoveredTarget: {},
    FocusedInput: {},
    BlurredInput: {},
    ChangedSelect: { value: Schema.String },
});
// INIT
export const initialModel = {
    clicks: 0,
    doubleClicks: 0,
    hovered: false,
    focused: false,
    changed: '',
};
// UPDATE
export const update = (model, message) => Message.match(message, {
    ClickedButton: () => ({
        model: modifyFields(model, { clicks: Number.increment }),
    }),
    DoubleClickedButton: () => ({
        model: modifyFields(model, { doubleClicks: Number.increment }),
    }),
    HoveredTarget: () => ({
        model: modifyFields(model, { hovered: () => true }),
    }),
    FocusedInput: () => ({
        model: modifyFields(model, { focused: () => true }),
    }),
    BlurredInput: () => ({
        model: modifyFields(model, { focused: () => false }),
    }),
    ChangedSelect: ({ value }) => ({
        model: modifyFields(model, { changed: () => value }),
    }),
});
// VIEW
export const view = (model, h) => {
    return h.div([], [
        h.button([
            h.OnClick(Message.ClickedButton()),
            h.OnDoubleClick(Message.DoubleClickedButton()),
            h.OnMouseEnter(Message.HoveredTarget()),
            h.AriaLabel('action'),
        ], [`clicks=${model.clicks} dbl=${model.doubleClicks}`]),
        h.input([
            h.Role('textbox'),
            h.AriaLabel('name'),
            h.OnFocus(Message.FocusedInput()),
            h.OnBlur(Message.BlurredInput()),
        ]),
        h.select([
            h.AriaLabel('fruit'),
            h.OnChange(value => Message.ChangedSelect({ value })),
        ], [
            h.option([h.Value('apple')], ['Apple']),
            h.option([h.Value('banana')], ['Banana']),
        ]),
    ]);
};
