import { Effect, Schema } from 'effect';
import * as Command from '../../command/index.js';
import type { Document, HtmlBuilder } from '../../html/index.js';
import type * as Update from '../../update/index.js';
export declare const RawSource: Schema.Struct<{
    readonly kind: Schema.Literal<"Book">;
    readonly id: Schema.String;
}>;
export type RawSource = typeof RawSource.Type;
export declare const Source: Schema.Struct<{
    readonly kind: Schema.Literal<"Book">;
    readonly id: Schema.String;
}>;
export type Source = typeof Source.Type;
export declare const Model: Schema.Struct<{
    readonly sources: Schema.$Array<Schema.Struct<{
        readonly kind: Schema.Literal<"Book">;
        readonly id: Schema.String;
    }>>;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly ClickedReload: {};
    readonly CompletedReloadSources: {
        sources: Schema.$Array<Schema.Struct<{
            readonly kind: Schema.Literal<"Book">;
            readonly id: Schema.String;
        }>>;
    };
    readonly SelectedSource: {
        source: Schema.Struct<{
            readonly kind: Schema.Literal<"Book">;
            readonly id: Schema.String;
        }>;
    };
    readonly SubmittedNewSourceId: {
        id: Schema.String;
    };
}>;
export type Message = typeof Message.Type;
export declare const reloadedSources: ReadonlyArray<RawSource>;
export declare const ReloadSources: Command.CommandDefinitionNoArgs<"ReloadSources", Effect.Effect<{
    readonly _tag: "CompletedReloadSources";
    readonly sources: readonly {
        readonly kind: "Book";
        readonly id: string;
    }[];
}, never, never>>;
export declare const validSources: ReadonlyArray<RawSource>;
export declare const malformedSources: ReadonlyArray<RawSource>;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly sources: readonly {
            readonly kind: "Book";
            readonly id: string;
        }[];
    };
    commands?: Update.Commands<{
        readonly _tag: "ClickedReload";
    } | {
        readonly _tag: "CompletedReloadSources";
        readonly sources: readonly {
            readonly kind: "Book";
            readonly id: string;
        }[];
    } | {
        readonly _tag: "SelectedSource";
        readonly source: {
            readonly kind: "Book";
            readonly id: string;
        };
    } | {
        readonly _tag: "SubmittedNewSourceId";
        readonly id: string;
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Document;
//# sourceMappingURL=crashOnRender.d.ts.map