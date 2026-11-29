import { Effect, Schema } from 'effect';
import * as Command from '../../command/index.js';
import type { Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly email: Schema.String;
    readonly password: Schema.String;
    readonly status: Schema.Literals<readonly ["Idle", "Submitting", "LoggedIn", "Error"]>;
    readonly username: Schema.String;
    readonly error: Schema.String;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly UpdatedEmail: {
        value: Schema.String;
    };
    readonly UpdatedPassword: {
        value: Schema.String;
    };
    readonly SubmittedLogin: {};
    readonly SucceededAuthenticate: {
        username: Schema.String;
    };
    readonly FailedAuthenticate: {
        error: Schema.String;
    };
    readonly ClickedLogout: {};
}>;
export type Message = typeof Message.Type;
export declare const Authenticate: Command.CommandDefinitionNoArgs<"Authenticate", Effect.Effect<{
    readonly _tag: "SucceededAuthenticate";
    readonly username: string;
}, never, never>>;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly email: string;
        readonly password: string;
        readonly status: "Error" | "Idle" | "LoggedIn" | "Submitting";
        readonly username: string;
        readonly error: string;
    };
    commands?: Update.Commands<{
        readonly _tag: "ClickedLogout";
    } | {
        readonly _tag: "FailedAuthenticate";
        readonly error: string;
    } | {
        readonly _tag: "SubmittedLogin";
    } | {
        readonly _tag: "SucceededAuthenticate";
        readonly username: string;
    } | {
        readonly _tag: "UpdatedEmail";
        readonly value: string;
    } | {
        readonly _tag: "UpdatedPassword";
        readonly value: string;
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
//# sourceMappingURL=login.d.ts.map