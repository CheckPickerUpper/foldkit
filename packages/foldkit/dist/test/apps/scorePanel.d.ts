import { Schema } from 'effect';
import type { Html } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly score: Schema.Number;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly ClickedIncrement: {};
}>;
export type Message = typeof Message.Type;
export declare const initialModel: {
    readonly score: number;
};
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly score: number;
    };
    commands?: Update.Commands<{
        readonly _tag: "ClickedIncrement";
    }, never>;
    outMessage?: never;
}>;
export type ViewInputs = Readonly<{
    label: string;
    toView: (content: Readonly<{
        label: string;
        score: number;
    }>) => Html;
}>;
export declare const view: import("../../html/submodel.js").SubmodelView<{
    readonly score: number;
}, {
    readonly _tag: "ClickedIncrement";
}, Readonly<{
    label: string;
    toView: (content: Readonly<{
        label: string;
        score: number;
    }>) => Html;
}>>;
//# sourceMappingURL=scorePanel.d.ts.map