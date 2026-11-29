import { Number, Option, Schema } from 'effect';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
// MODEL
export const Model = Schema.Struct({
    pointerDownCount: Schema.Number,
    pointerUpCount: Schema.Number,
    lastPointerType: Schema.String,
    maybeLastPointerId: Schema.Option(Schema.Number),
});
// MESSAGE
const Message = defineMessageUnion({
    PressedPointerDown: { pointerType: Schema.String, pointerId: Schema.Number },
    ReleasedPointerUp: { pointerType: Schema.String },
});
// INIT
export const initialModel = {
    pointerDownCount: 0,
    pointerUpCount: 0,
    lastPointerType: '',
    maybeLastPointerId: Option.none(),
};
// UPDATE
export const update = (model, message) => Message.match(message, {
    PressedPointerDown: ({ pointerType, pointerId }) => ({
        model: modifyFields(model, {
            pointerDownCount: Number.increment,
            lastPointerType: () => pointerType,
            maybeLastPointerId: () => Option.some(pointerId),
        }),
    }),
    ReleasedPointerUp: ({ pointerType }) => ({
        model: modifyFields(model, {
            pointerUpCount: Number.increment,
            lastPointerType: () => pointerType,
        }),
    }),
});
// VIEW
export const view = (model, h) => {
    return h.div([], [
        h.button([
            h.AriaLabel('pointer target'),
            h.OnPointerDown((pointerType, _button, _screenX, _screenY, _timeStamp, _clientX, _clientY, pointerId) => Option.some(Message.PressedPointerDown({ pointerType, pointerId }))),
            h.OnPointerUp((_screenX, _screenY, pointerType, _timeStamp) => Option.some(Message.ReleasedPointerUp({ pointerType }))),
        ], [`down=${model.pointerDownCount} up=${model.pointerUpCount}`]),
        h.div([
            h.AriaLabel('nested target'),
            h.OnPointerDown((pointerType, _button, _screenX, _screenY, _timeStamp, _clientX, _clientY, pointerId) => Option.some(Message.PressedPointerDown({ pointerType, pointerId }))),
        ], [h.span([], [`type=${model.lastPointerType}`])]),
        h.span([h.AriaLabel('last pointer id')], [
            Option.match(model.maybeLastPointerId, {
                onNone: () => 'none',
                onSome: globalThis.String,
            }),
        ]),
        h.span([h.AriaLabel('no handler')], ['orphan']),
    ]);
};
