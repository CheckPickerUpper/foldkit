import { customElement } from '../../html/index.js';
import { defineMessageUnion } from '../../message/index.js';
// MESSAGE
export const Message = defineMessageUnion({
    IgnoredInteraction: {},
});
// UPDATE
export const update = (model, message) => Message.match(message, {
    IgnoredInteraction: () => ({ model }),
});
// VIEW
const TEST_ID = 'attribute-host';
export const testId = TEST_ID;
export const view = (model, h) => {
    const attributes = [h.DataAttribute('testid', TEST_ID), model.attribute];
    if (model.tagName === undefined) {
        return h.div(attributes);
    }
    else {
        return customElement()(model.tagName)(attributes);
    }
};
