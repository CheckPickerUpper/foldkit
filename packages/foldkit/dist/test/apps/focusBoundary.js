import { Schema } from 'effect';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
// MODEL
const FocusState = Schema.Literals(['Outside', 'Within']);
export const Model = Schema.Struct({
    focusState: FocusState,
});
// MESSAGE
export const Message = defineMessageUnion({
    EnteredFocusRegion: {},
    LeftFocusRegion: {},
});
// INIT
export const initialModel = {
    focusState: 'Outside',
};
// UPDATE
export const update = (model, message) => Message.match(message, {
    EnteredFocusRegion: () => ({
        model: modifyFields(model, { focusState: () => 'Within' }),
    }),
    LeftFocusRegion: () => ({
        model: modifyFields(model, { focusState: () => 'Outside' }),
    }),
});
// VIEW
export const view = (model, h) => h.div([
    h.Role('region'),
    h.AriaLabel('Editor'),
    h.OnFocusEnter(Message.EnteredFocusRegion()),
    h.OnFocusLeave(Message.LeftFocusRegion()),
], [
    h.input([h.AriaLabel('Editor input')]),
    h.button([], ['Format']),
    `focus=${model.focusState}`,
]);
