import { Effect, Schema } from 'effect';
import * as Command from '../../command/index.js';
import * as Update from '../../update/index.js';
export declare const ChildModel: Schema.Struct<{
    readonly status: Schema.Literals<readonly ["Idle", "Submitting", "Submitted"]>;
}>;
export type ChildModel = typeof ChildModel.Type;
export declare const ChildMessage: import("../../schema/index.js").MessageUnion<{
    readonly SubmittedForm: {};
    readonly SucceededSubmitForm: {
        id: Schema.String;
    };
    readonly CancelledForm: {};
    readonly CompletedResetForm: {};
}>;
export type ChildMessage = typeof ChildMessage.Type;
export declare const ChildOutMessage: import("../../schema/index.js").MessageUnion<{
    readonly RequestedSave: {
        id: Schema.String;
    };
    readonly RequestedCancel: {};
}>;
export type ChildOutMessage = typeof ChildOutMessage.Type;
export declare const SubmitForm: Command.CommandDefinitionNoArgs<"SubmitForm", Effect.Effect<{
    readonly _tag: "SucceededSubmitForm";
    readonly id: string;
}, never, never>>;
export declare const ResetForm: Command.CommandDefinitionNoArgs<"ResetForm", Effect.Effect<{
    readonly _tag: "CompletedResetForm";
}, never, never>>;
export declare const initialChildModel: ChildModel;
export declare const childUpdate: (_model: ChildModel, message: ChildMessage) => Readonly<{
    model: {
        readonly status: "Idle" | "Submitted" | "Submitting";
    };
    commands?: Update.Commands<{
        readonly _tag: "CancelledForm";
    } | {
        readonly _tag: "CompletedResetForm";
    } | {
        readonly _tag: "SubmittedForm";
    } | {
        readonly _tag: "SucceededSubmitForm";
        readonly id: string;
    }, never>;
    outMessage?: {
        readonly _tag: "RequestedCancel";
    } | {
        readonly _tag: "RequestedSave";
        readonly id: string;
    };
}>;
export declare const ParentModel: Schema.Struct<{
    readonly child: Schema.Struct<{
        readonly status: Schema.Literals<readonly ["Idle", "Submitting", "Submitted"]>;
    }>;
    readonly savedIds: Schema.$Array<Schema.String>;
    readonly cancelled: Schema.Boolean;
}>;
export type ParentModel = typeof ParentModel.Type;
export declare const ParentMessage: import("../../schema/index.js").MessageUnion<{
    readonly GotChildMessage: {
        message: import("../../schema/index.js").MessageUnion<{
            readonly SubmittedForm: {};
            readonly SucceededSubmitForm: {
                id: Schema.String;
            };
            readonly CancelledForm: {};
            readonly CompletedResetForm: {};
        }>;
    };
    readonly CompletedParentReset: {};
}>;
export type ParentMessage = typeof ParentMessage.Type;
export declare const initialParentModel: ParentModel;
export declare const parentUpdate: (parentModel: ParentModel, message: ParentMessage) => Readonly<{
    model: {
        readonly child: {
            readonly status: "Idle" | "Submitted" | "Submitting";
        };
        readonly savedIds: readonly string[];
        readonly cancelled: boolean;
    };
    commands?: Update.Commands<{
        readonly _tag: "CompletedParentReset";
    } | {
        readonly _tag: "GotChildMessage";
        readonly message: {
            readonly _tag: "CancelledForm";
        } | {
            readonly _tag: "CompletedResetForm";
        } | {
            readonly _tag: "SubmittedForm";
        } | {
            readonly _tag: "SucceededSubmitForm";
            readonly id: string;
        };
    }, never>;
    outMessage?: never;
}>;
//# sourceMappingURL=formChild.d.ts.map