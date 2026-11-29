import { Schema } from 'effect';
import type { Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly contextMenu: import("../../schema/index.js").TaggedUnion<{
        readonly Closed: {};
        readonly Open: {
            source: Schema.Literals<readonly ["Direct", "Inner", "Outer"]>;
        };
    }>;
    readonly openCount: Schema.Number;
}>;
export type Model = typeof Model.Type;
declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly OpenedContextMenu: {
        source: Schema.Literals<readonly ["Direct", "Inner", "Outer"]>;
    };
}>;
type Message = typeof Message.Type;
export declare const initialModel: {
    readonly contextMenu: {
        readonly _tag: "Closed";
    } | {
        readonly _tag: "Open";
        readonly source: "Direct" | "Inner" | "Outer";
    };
    readonly openCount: number;
};
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly contextMenu: {
            readonly _tag: "Closed";
        } | {
            readonly _tag: "Open";
            readonly source: "Direct" | "Inner" | "Outer";
        };
        readonly openCount: number;
    };
    commands?: Update.Commands<{
        readonly _tag: "OpenedContextMenu";
        readonly source: "Direct" | "Inner" | "Outer";
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
export {};
//# sourceMappingURL=contextMenu.d.ts.map