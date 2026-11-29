import { Schema } from 'effect';
import { defineMessageUnion } from '../../message/index.js';
// MODEL
export const Model = Schema.Struct({ label: Schema.String });
// MESSAGE
export const Message = defineMessageUnion({
    ClickedLogout: {},
    CompletedAction: {},
});
// OUT MESSAGE
export const OutMessage = defineMessageUnion({
    RequestedLogout: {},
});
// INIT
export const initialModel = { label: 'Log out' };
// UPDATE
export const update = (model, message) => Message.match(message, {
    ClickedLogout: () => ({
        model,
        outMessage: OutMessage.RequestedLogout(),
    }),
    CompletedAction: () => ({ model }),
});
// VIEW
export const view = (model, h) => {
    return h.div([], [
        h.button([h.OnClick(Message.ClickedLogout()), h.Role('button')], [model.label]),
    ]);
};
