import { Effect, Schema } from 'effect';
import * as Command from '../../command/index.js';
import type { Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly commits: Schema.Number;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly Committed: {};
    readonly Reset: {};
    readonly CompletedRecordReset: {};
}>;
export type Message = typeof Message.Type;
/** Left unresolved by a test that wants a bookkeeping violation alongside a
 *  fall-through, so the two end-of-scene checks can be ordered. */
export declare const RecordReset: Command.CommandDefinitionNoArgs<"RecordReset", Effect.Effect<{
    readonly _tag: "CompletedRecordReset";
}, never, never>>;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly commits: number;
    };
    commands?: Update.Commands<{
        readonly _tag: "Committed";
    } | {
        readonly _tag: "CompletedRecordReset";
    } | {
        readonly _tag: "Reset";
    }, never>;
    outMessage?: never;
}>;
export declare const appId = "selective-keys";
export declare const resetId = "selective-keys-reset";
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
//# sourceMappingURL=selectiveKeys.d.ts.map