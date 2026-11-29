import { Schema } from 'effect';
import type { Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly clicks: Schema.Number;
    readonly childClicks: Schema.Number;
    readonly doubleClicks: Schema.Number;
    readonly submissions: Schema.Number;
}>;
export type Model = typeof Model.Type;
declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly ClickedChild: {};
    readonly ClickedContainer: {};
    readonly DoubleClickedContainer: {};
    readonly SubmittedForm: {};
}>;
type Message = typeof Message.Type;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly clicks: number;
        readonly childClicks: number;
        readonly doubleClicks: number;
        readonly submissions: number;
    };
    commands?: Update.Commands<{
        readonly _tag: "ClickedChild";
    } | {
        readonly _tag: "ClickedContainer";
    } | {
        readonly _tag: "DoubleClickedContainer";
    } | {
        readonly _tag: "SubmittedForm";
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
export {};
//# sourceMappingURL=bubbling.d.ts.map