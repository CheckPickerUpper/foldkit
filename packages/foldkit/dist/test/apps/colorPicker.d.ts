import { Schema } from 'effect';
import * as CustomElement from '../../customElement/index.js';
import type { Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const hexColorPicker: CustomElement.CustomElementSpec<"hex-color-picker", {
    color: Schema.String;
}, {
    'color-changed': Schema.Struct<{
        readonly value: Schema.String;
    }>;
}>;
export declare const Model: Schema.Struct<{
    readonly color: Schema.String;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly ChangedColor: {
        value: Schema.String;
    };
}>;
export type Message = typeof Message.Type;
export declare const initialModel: {
    readonly color: string;
};
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly color: string;
    };
    commands?: Update.Commands<{
        readonly _tag: "ChangedColor";
        readonly value: string;
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
export declare const viewWithoutHandler: (model: Model, h: HtmlBuilder<Message>) => Html;
//# sourceMappingURL=colorPicker.d.ts.map