import { Schema } from 'effect';
import type { Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly focusState: Schema.Literals<readonly ["Outside", "Within"]>;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly EnteredFocusRegion: {};
    readonly LeftFocusRegion: {};
}>;
export type Message = typeof Message.Type;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly focusState: "Outside" | "Within";
    };
    commands?: Update.Commands<{
        readonly _tag: "EnteredFocusRegion";
    } | {
        readonly _tag: "LeftFocusRegion";
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
//# sourceMappingURL=focusBoundary.d.ts.map