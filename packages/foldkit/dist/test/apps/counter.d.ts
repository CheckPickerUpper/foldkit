import { Effect, Schema } from 'effect';
import * as Command from '../../command/index.js';
import type { Html, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly count: Schema.Number;
    readonly log: Schema.$Array<Schema.Number>;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly ClickedIncrement: {};
    readonly ClickedDecrement: {};
    readonly ClickedFetch: {};
    readonly ClickedFetchById: {
        id: Schema.Number;
    };
    readonly Ticked: {};
    readonly PolledCount: {};
    readonly StartedThreeFetches: {};
    readonly StartedTwoFetchesById: {};
    readonly StartedMixedFetches: {};
    readonly SucceededFetchCount: {
        count: Schema.Number;
    };
    readonly FailedFetchCount: {
        error: Schema.String;
    };
}>;
export type Message = typeof Message.Type;
export declare const FetchCount: Command.CommandDefinitionNoArgs<"FetchCount", Effect.Effect<{
    readonly _tag: "SucceededFetchCount";
    readonly count: number;
}, never, never>>;
export declare const FetchCountById: Command.CommandDefinitionWithArgs<"FetchCountById", {
    id: Schema.Number;
}, Effect.Effect<{
    readonly _tag: "SucceededFetchCount";
    readonly count: number;
}, never, never>>;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly count: number;
        readonly log: readonly number[];
    };
    commands?: Update.Commands<{
        readonly _tag: "ClickedDecrement";
    } | {
        readonly _tag: "ClickedFetch";
    } | {
        readonly _tag: "ClickedFetchById";
        readonly id: number;
    } | {
        readonly _tag: "ClickedIncrement";
    } | {
        readonly _tag: "FailedFetchCount";
        readonly error: string;
    } | {
        readonly _tag: "PolledCount";
    } | {
        readonly _tag: "StartedMixedFetches";
    } | {
        readonly _tag: "StartedThreeFetches";
    } | {
        readonly _tag: "StartedTwoFetchesById";
    } | {
        readonly _tag: "SucceededFetchCount";
        readonly count: number;
    } | {
        readonly _tag: "Ticked";
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
//# sourceMappingURL=counter.d.ts.map