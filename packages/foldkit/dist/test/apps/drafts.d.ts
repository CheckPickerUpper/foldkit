import { Effect, Schema } from 'effect';
import type { Document, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const SaveStatus: Schema.Literals<readonly ["Editing", "Saving", "Saved"]>;
export type SaveStatus = typeof SaveStatus.Type;
export declare const Model: Schema.Struct<{
    readonly revision: Schema.Number;
    readonly status: Schema.Literals<readonly ["Editing", "Saving", "Saved"]>;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly ClickedSaveDraft: {};
    readonly SucceededSaveDraft: {
        revision: Schema.Number;
    };
}>;
export type Message = typeof Message.Type;
export declare const SaveDraftArgs: Schema.Struct<{
    readonly revision: Schema.Number;
}>;
export type SaveDraftArgs = typeof SaveDraftArgs.Type;
export declare const SaveDraft: import("../../command/interruptible/interruptible.js").DefinitionWithArgsNameKeyed<"SaveDraft", {
    readonly revision: Schema.Number;
}, Effect.Effect<{
    readonly _tag: "SucceededSaveDraft";
    readonly revision: number;
}, never, never>>;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly revision: number;
        readonly status: "Editing" | "Saved" | "Saving";
    };
    commands?: Update.Commands<{
        readonly _tag: "ClickedSaveDraft";
    } | {
        readonly _tag: "SucceededSaveDraft";
        readonly revision: number;
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Document;
//# sourceMappingURL=drafts.d.ts.map