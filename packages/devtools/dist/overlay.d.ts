import { Context, Effect, HashSet, Option, Schema, SubscriptionRef } from 'effect';
import * as Command from 'foldkit/command';
import { type CommandRecord, type DevToolsStore, type MountRecord, type StoreState } from 'foldkit/devtools-host';
import type { DevToolsMode, DevToolsPosition } from 'foldkit/runtime';
export declare const Model: Schema.Struct<{
    readonly isOpen: Schema.Boolean;
    readonly isMobile: Schema.Boolean;
    readonly screen: Schema.Literals<readonly ["Messages", "Settings"]>;
    readonly entries: Schema.$Array<Schema.Struct<{
        readonly tag: Schema.String;
        readonly submodelPath: Schema.$Array<Schema.String>;
        readonly maybeLeafTag: Schema.Option<Schema.String>;
        readonly commands: Schema.$Array<Schema.Struct<{
            readonly name: Schema.String;
            readonly args: Schema.Option<Schema.$Record<Schema.String, Schema.Unknown>>;
            readonly maybeSubmodelPath: Schema.Option<Schema.$Array<Schema.String>>;
        }>>;
        readonly mountStarts: Schema.$Array<Schema.Struct<{
            readonly name: Schema.String;
            readonly args: Schema.Option<Schema.$Record<Schema.String, Schema.Unknown>>;
        }>>;
        readonly mountEnds: Schema.$Array<Schema.Struct<{
            readonly name: Schema.String;
            readonly args: Schema.Option<Schema.$Record<Schema.String, Schema.Unknown>>;
        }>>;
        readonly timestamp: Schema.Number;
        readonly isModelChanged: Schema.Boolean;
    }>>;
    readonly initCommands: Schema.$Array<Schema.Struct<{
        readonly name: Schema.String;
        readonly args: Schema.Option<Schema.$Record<Schema.String, Schema.Unknown>>;
        readonly maybeSubmodelPath: Schema.Option<Schema.$Array<Schema.String>>;
    }>>;
    readonly initMountStarts: Schema.$Array<Schema.Struct<{
        readonly name: Schema.String;
        readonly args: Schema.Option<Schema.$Record<Schema.String, Schema.Unknown>>;
    }>>;
    readonly startIndex: Schema.Number;
    readonly isPaused: Schema.Boolean;
    readonly pausedAtIndex: Schema.Number;
    readonly selectedIndex: Schema.Number;
    readonly isFollowingLatest: Schema.Boolean;
    readonly isFollowingTop: Schema.Boolean;
    readonly maybeInspectedModel: Schema.Option<Schema.Unknown>;
    readonly maybeInspectedMessage: Schema.Option<Schema.Unknown>;
    readonly submodelTags: Schema.$Array<Schema.String>;
    readonly maybeSubmodelFilter: Schema.Option<Schema.String>;
    readonly isFlattened: Schema.Boolean;
    readonly submodelFilterListbox: Schema.Struct<{
        readonly id: Schema.String;
        readonly isOpen: Schema.Boolean;
        readonly isAnimated: Schema.Boolean;
        readonly isModal: Schema.Boolean;
        readonly orientation: Schema.Literals<readonly ["Vertical", "Horizontal"]>;
        readonly animation: Schema.Struct<{
            readonly id: Schema.String;
            readonly isShowing: Schema.Boolean;
            readonly transitionState: Schema.Literals<readonly ["Idle", "EnterStart", "EnterAnimating", "LeaveStart", "LeaveAnimating"]>;
            readonly transitionGeneration: Schema.Number;
        }>;
        readonly maybeActiveItemIndex: Schema.Option<Schema.Number>;
        readonly activationTrigger: Schema.Literals<readonly ["Pointer", "Keyboard"]>;
        readonly searchQuery: Schema.String;
        readonly searchVersion: Schema.Number;
        readonly maybeLastPointerPosition: Schema.Option<Schema.Struct<{
            readonly screenX: Schema.Number;
            readonly screenY: Schema.Number;
        }>>;
        readonly maybeLastButtonPointerType: Schema.Option<Schema.String>;
    }>;
    readonly expandedPaths: Schema.HashSet<Schema.String>;
    readonly changedPaths: Schema.HashSet<Schema.String>;
    readonly affectedPaths: Schema.HashSet<Schema.String>;
    readonly copyStates: Schema.HashMap<Schema.String, import("foldkit/schema").TaggedUnion<{
        readonly Copying: {
            requestId: Schema.Number;
        };
        readonly Copied: {
            requestId: Schema.Number;
        };
    }>>;
    readonly nextCopyRequestId: Schema.Number;
    readonly maybePendingScrubIndex: Schema.Option<Schema.Number>;
    readonly inspectorTabs: Schema.Struct<{
        readonly id: Schema.String;
        readonly maybeFocusedIndex: Schema.Option<Schema.Number>;
        readonly activationMode: Schema.Literals<readonly ["Automatic", "Manual"]>;
    }>;
    readonly activeInspectorTab: Schema.Literals<readonly ["Model", "Message", "Commands", "Mounts"]>;
    readonly scrubberSlider: Schema.suspend<Schema.Struct<{
        readonly id: Schema.String;
        readonly min: Schema.Number;
        readonly max: Schema.Number;
        readonly step: Schema.Number;
        readonly dragState: import("foldkit/schema").TaggedUnion<{
            readonly Idle: {};
            readonly Dragging: {
                originValue: Schema.Number;
            };
        }>;
    }>>;
    readonly scrubberValue: Schema.Number;
}>;
declare const StoreService_base: Context.ServiceClass<StoreService, "foldkit/DevToolsStore", Readonly<{
    recordInit: (model: unknown, commands: ReadonlyArray<CommandRecord>, mountStarts?: ReadonlyArray<MountRecord>) => Effect.Effect<void>;
    recordMessage: (message: Readonly<{
        _tag: string;
    }>, modelBeforeUpdate: unknown, modelAfterUpdate: unknown, commands: ReadonlyArray<CommandRecord>, isModelChanged: boolean) => Effect.Effect<void>;
    recordResolvedCommand: (id: number, submodelPath: ReadonlyArray<string>) => Effect.Effect<void>;
    updateLatestModel: (model: unknown) => Effect.Effect<void>;
    attachRenderedMounts: (mountStarts: ReadonlyArray<MountRecord>, mountEnds: ReadonlyArray<MountRecord>) => Effect.Effect<void>;
    getModelAtIndex: (index: number) => Effect.Effect<unknown>;
    getMessageAtIndex: (index: number) => Effect.Effect<Option.Option<unknown>>;
    getDiffAtIndex: (index: number) => Effect.Effect<Readonly<{
        changedPaths: HashSet.HashSet<string>;
        affectedPaths: HashSet.HashSet<string>;
    }>>;
    jumpTo: (index: number) => Effect.Effect<unknown>;
    resume: Effect.Effect<void>;
    clear: Effect.Effect<void>;
    stateRef: SubscriptionRef.SubscriptionRef<StoreState>;
}>>;
declare class StoreService extends StoreService_base {
}
declare const ShadowRootService_base: Context.ServiceClass<ShadowRootService, "foldkit/DevToolsShadowRoot", ShadowRoot>;
declare class ShadowRootService extends ShadowRootService_base {
}
export declare const LockScroll: Command.CommandDefinitionNoArgs<"LockScroll", Effect.Effect<{
    readonly _tag: "CompletedLockScroll";
}, never, never>>;
export declare const UnlockScroll: Command.CommandDefinitionNoArgs<"UnlockScroll", Effect.Effect<{
    readonly _tag: "CompletedUnlockScroll";
}, never, never>>;
export declare const PersistDevToolsState: Command.CommandDefinitionWithArgs<"PersistDevToolsState", {
    isOpen: Schema.Boolean;
    isFlattened: Schema.Boolean;
}, Effect.Effect<{
    readonly _tag: "CompletedPersistDevToolsState";
}, never, never>>;
export declare const JumpToAndInspect: Command.CommandDefinitionWithArgs<"JumpToAndInspect", {
    index: Schema.Number;
}, Effect.Effect<{
    readonly _tag: "ReceivedInspectedState";
    readonly model: unknown;
    readonly maybeMessage: Option.Option<unknown>;
    readonly changedPaths: HashSet.HashSet<string>;
    readonly affectedPaths: HashSet.HashSet<string>;
}, never, StoreService>>;
export declare const InspectState: Command.CommandDefinitionWithArgs<"InspectState", {
    index: Schema.Number;
}, Effect.Effect<{
    readonly _tag: "ReceivedInspectedState";
    readonly model: unknown;
    readonly maybeMessage: Option.Option<unknown>;
    readonly changedPaths: HashSet.HashSet<string>;
    readonly affectedPaths: HashSet.HashSet<string>;
}, never, StoreService>>;
export declare const InspectLatest: Command.CommandDefinitionNoArgs<"InspectLatest", Effect.Effect<{
    readonly _tag: "ReceivedInspectedState";
    readonly model: unknown;
    readonly maybeMessage: Option.Option<unknown>;
    readonly changedPaths: HashSet.HashSet<string>;
    readonly affectedPaths: HashSet.HashSet<string>;
}, never, StoreService>>;
export declare const Resume: Command.CommandDefinitionNoArgs<"Resume", Effect.Effect<{
    readonly _tag: "CompletedResume";
}, never, StoreService>>;
export declare const Clear: Command.CommandDefinitionNoArgs<"Clear", Effect.Effect<{
    readonly _tag: "CompletedClear";
}, never, StoreService>>;
export declare const CopyPayloadToClipboard: Command.CommandDefinitionWithArgs<"CopyPayloadToClipboard", {
    targetId: Schema.String;
    requestId: Schema.Number;
    payload: Schema.Unknown;
}, Effect.Effect<{
    readonly _tag: "SucceededCopyPayloadToClipboard";
    readonly targetId: string;
    readonly requestId: number;
} | {
    readonly _tag: "FailedCopyPayloadToClipboard";
    readonly targetId: string;
    readonly requestId: number;
}, never, never>>;
export declare const WaitBeforeHidingCopyIndicator: Command.CommandDefinitionWithArgs<"WaitBeforeHidingCopyIndicator", {
    targetId: Schema.String;
    requestId: Schema.Number;
}, Effect.Effect<{
    readonly _tag: "CompletedWaitBeforeHidingCopyIndicator";
    readonly targetId: string;
    readonly requestId: number;
}, never, never>>;
export declare const ScrollToTop: Command.CommandDefinitionNoArgs<"ScrollToTop", Effect.Effect<{
    readonly _tag: "CompletedScrollToTop";
}, never, ShadowRootService>>;
export declare const createOverlay: (store: DevToolsStore, position: DevToolsPosition, mode: DevToolsMode, maybeBanner: Option.Option<string>) => Effect.Effect<void, never, import("effect/Scope").Scope>;
export {};
//# sourceMappingURL=overlay.d.ts.map