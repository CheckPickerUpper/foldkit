import type { Attribute, Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly IgnoredInteraction: {};
}>;
export type Message = typeof Message.Type;
export type Model = Readonly<{
    attribute: Attribute<Message>;
    tagName?: string;
}>;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: Readonly<{
        attribute: Attribute<Message>;
        tagName?: string;
    }>;
    commands?: Update.Commands<{
        readonly _tag: "IgnoredInteraction";
    }, never>;
    outMessage?: never;
}>;
export declare const testId = "attribute-host";
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
//# sourceMappingURL=attributes.d.ts.map