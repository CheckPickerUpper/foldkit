import { Option, Schema } from 'effect';
import type { Html, HtmlBuilder } from '../../html/index.js';
import * as ManagedResource from '../../managedResource/index.js';
import type * as Update from '../../update/index.js';
export declare const Model: Schema.Struct<{
    readonly isFeedOpen: Schema.Boolean;
    readonly status: Schema.Literals<readonly ["Disconnected", "Connected", "Failed"]>;
}>;
export type Model = typeof Model.Type;
export declare const Message: import("../../schema/index.js").MessageUnion<{
    readonly ClickedToggleFeed: {};
    readonly AcquiredFeedSocket: {
        socketId: Schema.String;
    };
    readonly ReleasedFeedSocket: {};
    readonly FailedAcquireFeedSocket: {
        error: Schema.String;
    };
}>;
export type Message = typeof Message.Type;
export type FeedSocket = Readonly<{
    socketId: string;
}>;
export declare const feedResources: {
    feedSocket: ManagedResource.Entry<{
        readonly isFeedOpen: boolean;
        readonly status: "Connected" | "Disconnected" | "Failed";
    }, {
        readonly _tag: "AcquiredFeedSocket";
        readonly socketId: string;
    } | {
        readonly _tag: "ClickedToggleFeed";
    } | {
        readonly _tag: "FailedAcquireFeedSocket";
        readonly error: string;
    } | {
        readonly _tag: "ReleasedFeedSocket";
    }, Option.Option<{
        readonly channel: string;
    }>, Readonly<{
        socketId: string;
    }>, ManagedResource.ManagedResourceService<"FeedSocket">, (socket: Readonly<{
        socketId: string;
    }>) => {
        readonly _tag: "AcquiredFeedSocket";
        readonly socketId: string;
    }>;
    presence: ManagedResource.Entry<{
        readonly isFeedOpen: boolean;
        readonly status: "Connected" | "Disconnected" | "Failed";
    }, {
        readonly _tag: "AcquiredFeedSocket";
        readonly socketId: string;
    } | {
        readonly _tag: "ClickedToggleFeed";
    } | {
        readonly _tag: "FailedAcquireFeedSocket";
        readonly error: string;
    } | {
        readonly _tag: "ReleasedFeedSocket";
    }, Option.Option<null>, string, ManagedResource.ManagedResourceService<"Presence">, () => {
        readonly _tag: "AcquiredFeedSocket";
        readonly socketId: string;
    }>;
};
export declare const initialModel: {
    readonly isFeedOpen: boolean;
    readonly status: "Connected" | "Disconnected" | "Failed";
};
export declare const update: (model: Model, message: Message) => Readonly<{
    model: {
        readonly isFeedOpen: boolean;
        readonly status: "Connected" | "Disconnected" | "Failed";
    };
    commands?: Update.Commands<{
        readonly _tag: "AcquiredFeedSocket";
        readonly socketId: string;
    } | {
        readonly _tag: "ClickedToggleFeed";
    } | {
        readonly _tag: "FailedAcquireFeedSocket";
        readonly error: string;
    } | {
        readonly _tag: "ReleasedFeedSocket";
    }, never>;
    outMessage?: never;
}>;
export declare const view: (model: Model, h: HtmlBuilder<Message>) => Html;
//# sourceMappingURL=feedSocket.d.ts.map