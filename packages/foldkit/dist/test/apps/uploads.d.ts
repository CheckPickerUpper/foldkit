import { Effect, Schema } from 'effect';
import * as Interruptible from '../../command/interruptible/index.js';
import type { Document, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const UploadStatus: Schema.Literals<readonly ["Uploading", "Done", "Cancelled", "Failed"]>;
export type UploadStatus = typeof UploadStatus.Type;
export declare const Upload: Schema.Struct<{
    readonly id: Schema.Number;
    readonly status: Schema.Literals<readonly ["Uploading", "Done", "Cancelled", "Failed"]>;
}>;
export type Upload = typeof Upload.Type;
export declare const Model: Schema.Struct<{
    readonly uploadId: Schema.Number;
    readonly uploads: Schema.$Array<Schema.Struct<{
        readonly id: Schema.Number;
        readonly status: Schema.Literals<readonly ["Uploading", "Done", "Cancelled", "Failed"]>;
    }>>;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly ClickedStartUpload: {};
    readonly ClickedRetryUpload: {
        uploadId: Schema.Number;
    };
    readonly ClickedCancelUpload: {
        uploadId: Schema.Number;
    };
    readonly SucceededUploadFile: {
        uploadId: Schema.Number;
    };
    readonly FailedUploadFile: {
        uploadId: Schema.Number;
    };
    readonly CompletedCancelUploadFile: {
        uploadId: Schema.Number;
        outcome: import("../../schema/index.js").TaggedUnion<{
            readonly Interrupted: {};
            readonly NotFound: {};
        }>;
    };
}>;
export type Message = typeof Message.Type;
export declare const UploadFileArgs: Schema.Struct<{
    readonly uploadId: Schema.Number;
}>;
export type UploadFileArgs = typeof UploadFileArgs.Type;
export declare const UploadFile: Interruptible.DefinitionWithArgs<"UploadFile", {
    readonly uploadId: Schema.Number;
}, Pick<{
    readonly uploadId: number;
}, "uploadId">, Effect.Effect<{
    readonly _tag: "SucceededUploadFile";
    readonly uploadId: number;
}, never, never>>;
export declare const CancelUploadFile: ({ uploadId }: UploadFileArgs) => Readonly<{
    name: "UploadFile.Interrupt";
    args: Pick<{
        readonly uploadId: number;
    }, "uploadId">;
    interruptsKey: string;
    effect: Effect.Effect<{
        readonly _tag: "CompletedCancelUploadFile";
        readonly uploadId: number;
        readonly outcome: {
            readonly _tag: "Interrupted";
        } | {
            readonly _tag: "NotFound";
        };
    }, never, never>;
}>;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly uploadId: number;
        readonly uploads: readonly {
            readonly id: number;
            readonly status: "Cancelled" | "Done" | "Failed" | "Uploading";
        }[];
    };
    commands?: Update.Commands<{
        readonly _tag: "ClickedCancelUpload";
        readonly uploadId: number;
    } | {
        readonly _tag: "ClickedRetryUpload";
        readonly uploadId: number;
    } | {
        readonly _tag: "ClickedStartUpload";
    } | {
        readonly _tag: "CompletedCancelUploadFile";
        readonly uploadId: number;
        readonly outcome: {
            readonly _tag: "Interrupted";
        } | {
            readonly _tag: "NotFound";
        };
    } | {
        readonly _tag: "FailedUploadFile";
        readonly uploadId: number;
    } | {
        readonly _tag: "SucceededUploadFile";
        readonly uploadId: number;
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Document;
//# sourceMappingURL=uploads.d.ts.map