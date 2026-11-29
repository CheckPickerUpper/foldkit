import { Schema } from 'effect';
import type { Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly lastKey: Schema.String;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly PressedSelfKey: {
        key: Schema.String;
    };
}>;
export type Message = typeof Message.Type;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly lastKey: string;
    };
    commands?: Update.Commands<{
        readonly _tag: "PressedSelfKey";
        readonly key: string;
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
//# sourceMappingURL=keypressSelf.d.ts.map