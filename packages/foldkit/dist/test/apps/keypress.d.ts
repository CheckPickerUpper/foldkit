import { Schema } from 'effect';
import type { Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly lastKey: Schema.String;
    readonly isShifted: Schema.Boolean;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly PressedKey: {
        key: Schema.String;
    };
    readonly PressedShiftKey: {
        key: Schema.String;
    };
}>;
export type Message = typeof Message.Type;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly lastKey: string;
        readonly isShifted: boolean;
    };
    commands?: Update.Commands<{
        readonly _tag: "PressedKey";
        readonly key: string;
    } | {
        readonly _tag: "PressedShiftKey";
        readonly key: string;
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
//# sourceMappingURL=keypress.d.ts.map