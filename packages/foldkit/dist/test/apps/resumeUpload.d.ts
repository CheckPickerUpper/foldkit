import { Effect, Option, Schema } from 'effect';
import * as Command from '../../command/index.js';
import type { Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly maybeResume: Schema.Option<Schema.Schema<File>>;
    readonly maybePreviewDataUrl: Schema.Option<Schema.String>;
    readonly readStatus: Schema.Literals<readonly ["Idle", "Reading", "Failed"]>;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly ClickedChooseResume: {};
    readonly CompletedSelectResume: {
        file: Schema.Schema<File>;
    };
    readonly CancelledSelectResume: {};
    readonly SucceededReadPreview: {
        dataUrl: Schema.String;
    };
    readonly FailedReadPreview: {};
    readonly ClickedRemoveResume: {};
}>;
export type Message = typeof Message.Type;
export declare const SelectResume: Command.CommandDefinitionNoArgs<"SelectResume", Effect.Effect<{
    readonly _tag: "CancelledSelectResume";
} | {
    readonly _tag: "CompletedSelectResume";
    readonly file: File;
}, never, never>>;
export declare const ReadResumePreview: Command.CommandDefinitionWithArgs<"ReadResumePreview", {
    file: Schema.Schema<File>;
}, Effect.Effect<{
    readonly _tag: "SucceededReadPreview";
    readonly dataUrl: string;
} | {
    readonly _tag: "FailedReadPreview";
}, never, never>>;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly maybeResume: Option.Option<File>;
        readonly maybePreviewDataUrl: Option.Option<string>;
        readonly readStatus: "Failed" | "Idle" | "Reading";
    };
    commands?: Update.Commands<{
        readonly _tag: "CancelledSelectResume";
    } | {
        readonly _tag: "ClickedChooseResume";
    } | {
        readonly _tag: "ClickedRemoveResume";
    } | {
        readonly _tag: "CompletedSelectResume";
        readonly file: File;
    } | {
        readonly _tag: "FailedReadPreview";
    } | {
        readonly _tag: "SucceededReadPreview";
        readonly dataUrl: string;
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
//# sourceMappingURL=resumeUpload.d.ts.map