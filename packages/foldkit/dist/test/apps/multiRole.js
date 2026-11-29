import { Number, Schema } from 'effect';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
// MODEL
export const Model = Schema.Struct({ clicks: Schema.Number });
// MESSAGE
export const Message = defineMessageUnion({
    ClickedFallback: {},
});
// INIT
export const initialModel = { clicks: 0 };
// UPDATE
export const update = (model, message) => Message.match(message, {
    ClickedFallback: () => ({
        model: modifyFields(model, { clicks: Number.increment }),
    }),
});
// VIEW
export const view = (model, h) => {
    return h.div([], [
        h.div([h.Role('doc-subtitle heading'), h.OnClick(Message.ClickedFallback())], [`Fallback element clicks=${model.clicks}`]),
    ]);
};
