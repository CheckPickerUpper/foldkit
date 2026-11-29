import { Schema } from 'effect';
import type { Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly label: Schema.String;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly ClickedLogout: {};
    readonly CompletedAction: {};
}>;
export type Message = typeof Message.Type;
export declare const OutMessage: import("../../schema/index.js").MessageUnion<{
    readonly RequestedLogout: {};
}>;
export type OutMessage = typeof OutMessage.Type;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly label: string;
    };
    commands?: Update.Commands<{
        readonly _tag: "ClickedLogout";
    } | {
        readonly _tag: "CompletedAction";
    }, never>;
    outMessage?: {
        readonly _tag: "RequestedLogout";
    };
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
//# sourceMappingURL=logoutButton.d.ts.map