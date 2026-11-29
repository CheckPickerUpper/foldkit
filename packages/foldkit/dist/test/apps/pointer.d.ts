import { Option, Schema } from 'effect';
import type { Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly pointerDownCount: Schema.Number;
    readonly pointerUpCount: Schema.Number;
    readonly lastPointerType: Schema.String;
    readonly maybeLastPointerId: Schema.Option<Schema.Number>;
}>;
export type Model = typeof Model.Type;
declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly PressedPointerDown: {
        pointerType: Schema.String;
        pointerId: Schema.Number;
    };
    readonly ReleasedPointerUp: {
        pointerType: Schema.String;
    };
}>;
type Message = typeof Message.Type;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly pointerDownCount: number;
        readonly pointerUpCount: number;
        readonly lastPointerType: string;
        readonly maybeLastPointerId: Option.Option<number>;
    };
    commands?: Update.Commands<{
        readonly _tag: "PressedPointerDown";
        readonly pointerType: string;
        readonly pointerId: number;
    } | {
        readonly _tag: "ReleasedPointerUp";
        readonly pointerType: string;
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
export {};
//# sourceMappingURL=pointer.d.ts.map