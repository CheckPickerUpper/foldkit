import { Option, Schema } from 'effect';
import type { Html, HtmlBuilder } from '../../html/index.js';
import * as Mount from '../../mount/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly isOpen: Schema.Boolean;
    readonly measuredWidth: Schema.OptionFromNullOr<Schema.Number>;
    readonly count: Schema.Number;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly ClickedToggle: {};
    readonly MeasuredPanel: {
        width: Schema.Number;
    };
    readonly CompletedFocusButton: {};
    readonly FailedMountSidebar: {
        reason: Schema.String;
    };
    readonly ClickedIncrement: {};
    readonly ScrolledTo: {
        offset: Schema.Number;
    };
}>;
export type Message = typeof Message.Type;
export declare const MeasurePanel: Mount.MountDefinitionNoArgs<"MeasurePanel", {
    readonly _tag: "FailedMountSidebar";
    readonly reason: string;
} | {
    readonly _tag: "MeasuredPanel";
    readonly width: number;
}>;
export declare const FocusButton: Mount.MountDefinitionNoArgs<"FocusButton", {
    readonly _tag: "CompletedFocusButton";
}>;
export declare const ScrollList: Mount.MountDefinitionWithArgs<"ScrollList", {
    offset: Schema.Number;
}, {
    readonly _tag: "ScrolledTo";
    readonly offset: number;
}>;
export declare const initialModel: Model;
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly isOpen: boolean;
        readonly measuredWidth: Option.Option<number>;
        readonly count: number;
    };
    commands?: Update.Commands<{
        readonly _tag: "ClickedIncrement";
    } | {
        readonly _tag: "ClickedToggle";
    } | {
        readonly _tag: "CompletedFocusButton";
    } | {
        readonly _tag: "FailedMountSidebar";
        readonly reason: string;
    } | {
        readonly _tag: "MeasuredPanel";
        readonly width: number;
    } | {
        readonly _tag: "ScrolledTo";
        readonly offset: number;
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
/** A view that always renders both the toggle button and the panel, exposing
 *  two MeasurePanel mounts simultaneously so we can exercise the (name,
 *  occurrence) tracking. */
export declare const twoPanelView: (model: Model, h: HtmlBuilder<Message>) => Html;
/** A view that renders an arg-bearing Mount so Scene tests can exercise
 *  Instance-based mount matching (matcher's args structurally equal the
 *  pending Mount's args). The chosen `offset` flows through `ScrollList`'s
 *  args and is observable on the rendered Mount marker. */
export declare const scrollListView: (offset: number, h: HtmlBuilder<Message>) => Html;
//# sourceMappingURL=mountPanel.d.ts.map