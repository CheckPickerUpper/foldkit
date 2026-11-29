import { Schema } from 'effect';
import { File } from '../../file/index.js';
import type { Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export type Model = Readonly<{
    receivedFiles: ReadonlyArray<File>;
}>;
export declare const initialModel: Model;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly ReceivedFiles: {
        files: Schema.$Array<Schema.Schema<globalThis.File>>;
    };
}>;
export type Message = typeof Message.Type;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: Readonly<{
        receivedFiles: ReadonlyArray<File>;
    }>;
    commands?: Update.Commands<{
        readonly _tag: "ReceivedFiles";
        readonly files: readonly globalThis.File[];
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
//# sourceMappingURL=fileUpload.d.ts.map