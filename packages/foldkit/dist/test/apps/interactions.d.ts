import { Schema } from 'effect';
import type { Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly clicks: Schema.Number;
    readonly doubleClicks: Schema.Number;
    readonly hovered: Schema.Boolean;
    readonly focused: Schema.Boolean;
    readonly changed: Schema.String;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly ClickedButton: {};
    readonly DoubleClickedButton: {};
    readonly HoveredTarget: {};
    readonly FocusedInput: {};
    readonly BlurredInput: {};
    readonly ChangedSelect: {
        value: Schema.String;
    };
}>;
export type Message = typeof Message.Type;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly clicks: number;
        readonly doubleClicks: number;
        readonly hovered: boolean;
        readonly focused: boolean;
        readonly changed: string;
    };
    commands?: Update.Commands<{
        readonly _tag: "BlurredInput";
    } | {
        readonly _tag: "ChangedSelect";
        readonly value: string;
    } | {
        readonly _tag: "ClickedButton";
    } | {
        readonly _tag: "DoubleClickedButton";
    } | {
        readonly _tag: "FocusedInput";
    } | {
        readonly _tag: "HoveredTarget";
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
//# sourceMappingURL=interactions.d.ts.map