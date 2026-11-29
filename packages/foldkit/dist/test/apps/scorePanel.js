import { Number, Schema } from 'effect';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
import { defineView } from '../../submodel/public.js';
// MODEL
export const Model = Schema.Struct({ score: Schema.Number });
// MESSAGE
export const Message = defineMessageUnion({
    ClickedIncrement: {},
});
// INIT
export const initialModel = Model.make({ score: 0 });
// UPDATE
export const update = (model, message) => Message.match(message, {
    ClickedIncrement: () => ({
        model: modifyFields(model, { score: Number.increment }),
    }),
});
export const view = defineView((model, viewInputs, h) => h.div([], [
    viewInputs.toView({ label: viewInputs.label, score: model.score }),
    h.button([h.OnClick(Message.ClickedIncrement()), h.Role('button')], ['Increment']),
]));
