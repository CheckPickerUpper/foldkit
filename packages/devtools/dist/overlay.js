import { brandViewResult as __foldkitBrandViewResult } from 'foldkit/brand'
import { clsx } from 'clsx';
import { Array, Context, Effect, Function, HashMap, HashSet, Match, Number, Option, Order, Predicate, Record, Schema, SchemaGetter, Stream, String, SubscriptionRef, pipe, } from 'effect';
import { KeyValueStore } from 'effect/persistence';
import { Update } from 'foldkit';
import * as Command from 'foldkit/command';
import { DEVTOOLS_HOST_ID, GOT_MESSAGE_PATTERN, INIT_INDEX, extractSubmodelInfo, isTagged, latestEntryIndex, toInspectableValue, } from 'foldkit/devtools-host';
import * as Dom from 'foldkit/dom';
import { lockScroll, unlockScroll } from 'foldkit/dom';
import { createKeyedLazy, createLazy, } from 'foldkit/html';
import { defineMessageUnion } from 'foldkit/message';
import { makeElement } from 'foldkit/runtime';
import { defineTaggedUnion } from 'foldkit/schema';
import { modifyFields } from 'foldkit/struct';
import * as Subscription from 'foldkit/subscription';
import { BrowserKeyValueStore } from '@effect/platform-browser';
import * as Listbox from '@foldkit/ui/listbox';
import * as Slider from '@foldkit/ui/slider';
import * as Switch from '@foldkit/ui/switch';
import * as Tabs from '@foldkit/ui/tabs';
import * as OptionExt from './internal/optionExtensions.js';
import { overlayStyles } from './overlay-styles.js';
const SubmodelFilterListbox = Listbox.create();
// MODEL
const DisplayCommand = Schema.Struct({
    name: Schema.String,
    args: Schema.Option(Schema.Record(Schema.String, Schema.Unknown)),
    maybeSubmodelPath: Schema.Option(Schema.Array(Schema.String)),
});
const DisplayMount = Schema.Struct({
    name: Schema.String,
    args: Schema.Option(Schema.Record(Schema.String, Schema.Unknown)),
});
const DisplayEntry = Schema.Struct({
    tag: Schema.String,
    submodelPath: Schema.Array(Schema.String),
    maybeLeafTag: Schema.Option(Schema.String),
    commands: Schema.Array(DisplayCommand),
    mountStarts: Schema.Array(DisplayMount),
    mountEnds: Schema.Array(DisplayMount),
    timestamp: Schema.Number,
    isModelChanged: Schema.Boolean,
});
const CopyState = defineTaggedUnion({
    Copying: { requestId: Schema.Number },
    Copied: { requestId: Schema.Number },
});
const INSPECTOR_TABS_ID = 'dt-inspector';
const SUBMODEL_FILTER_ID = 'dt-submodel-filter';
const FLATTEN_SWITCH_ID = 'dt-flatten-switch';
const SCRUBBER_SLIDER_ID = 'dt-scrubber';
const InspectorTab = Schema.Literals(['Model', 'Message', 'Commands', 'Mounts']);
const INSPECTOR_TABS = InspectorTab.literals;
const InspectorTabs = Tabs.create();
/**
 * `Schema.Unknown` whose equivalence is reference equality. Effect 4's default
 * equivalence for `Schema.Unknown` is `Equal.equals`, which walks the value
 * structurally (hash + compareRecords) instead of falling back to `===` like
 * Effect 3. The DevTools overlay holds whole user Model and Message snapshots
 * in fields typed as `Schema.Unknown`, so the runtime's per-dispatch
 * `modelEquivalence` check would otherwise walk the entire payload three
 * times every time the user dispatches a Message. The snapshots are
 * through-traffic (different reference per frame iff different content),
 * which makes reference equality the correct comparison.
 */
const UnknownByReference = Schema.Unknown.pipe(Schema.overrideToEquivalence(() => __foldkitBrandViewResult(((a, b) => __foldkitBrandViewResult((a === b), "@foldkit/devtools/overlay.js#anonymous~2")), "@foldkit/devtools/overlay.js#anonymous")));
/**
 * An inspected Model or Message snapshot, held in the overlay Model. Its JSON
 * form is `null`, which decodes to `Option.none()`. The runtime preserves the
 * overlay Model across a development reload by encoding it as JSON, and a
 * snapshot is an application value in its decoded form, which can hold values
 * with no JSON form, such as `Option`, `HashMap`, and `Date`. A restored
 * overlay shows the snapshot again once it inspects an entry, which the store
 * subscription does at once while the overlay follows the latest entry.
 */
const InspectedSnapshot = Schema.Option(UnknownByReference).annotate({
    toCodecJson: () => __foldkitBrandViewResult((Schema.link()(Schema.Null, {
        decode: SchemaGetter.succeed(Option.none()),
        encode: SchemaGetter.succeed(null),
    })), "@foldkit/devtools/overlay.js#toCodecJson"),
});
const Screen = Schema.Literals(['Messages', 'Settings']);
export const Model = Schema.Struct({
    isOpen: Schema.Boolean,
    isMobile: Schema.Boolean,
    screen: Screen,
    entries: Schema.Array(DisplayEntry),
    initCommands: Schema.Array(DisplayCommand),
    initMountStarts: Schema.Array(DisplayMount),
    startIndex: Schema.Number,
    isPaused: Schema.Boolean,
    pausedAtIndex: Schema.Number,
    selectedIndex: Schema.Number,
    isFollowingLatest: Schema.Boolean,
    isFollowingTop: Schema.Boolean,
    maybeInspectedModel: InspectedSnapshot,
    maybeInspectedMessage: InspectedSnapshot,
    submodelTags: Schema.Array(Schema.String),
    maybeSubmodelFilter: Schema.Option(Schema.String),
    isFlattened: Schema.Boolean,
    submodelFilterListbox: Listbox.Model,
    expandedPaths: Schema.HashSet(Schema.String),
    changedPaths: Schema.HashSet(Schema.String),
    affectedPaths: Schema.HashSet(Schema.String),
    copyStates: Schema.HashMap(Schema.String, CopyState),
    nextCopyRequestId: Schema.Number,
    maybePendingScrubIndex: Schema.Option(Schema.Number),
    inspectorTabs: Tabs.Model,
    activeInspectorTab: InspectorTab,
    // NOTE: empirically, inlining `Slider.Model` here throws
    // "Cannot read properties of undefined (reading 'ast')" when running slider
    // tests, because slider imports html → runtime → overlay, and overlay
    // references Slider.Model mid-cycle. Schema.suspend defers the read until after
    // the cycle resolves. Inlining Listbox.Model works in practice but goes
    // through the same import chain; the exact cause of the asymmetry isn't
    // pinned down. Suspend is the conservative fix until the runtime ↔ overlay
    // cycle is broken at the source.
    scrubberSlider: Schema.suspend(() => __foldkitBrandViewResult((Slider.Model), "@foldkit/devtools/overlay.js#anonymous~3")),
    scrubberValue: Schema.Number,
});
const Flags = Schema.Struct({
    isOpen: Schema.Boolean,
    isMobile: Schema.Boolean,
    isFlattened: Schema.Boolean,
    entries: Schema.Array(DisplayEntry),
    initCommands: Schema.Array(DisplayCommand),
    initMountStarts: Schema.Array(DisplayMount),
    startIndex: Schema.Number,
    isPaused: Schema.Boolean,
    pausedAtIndex: Schema.Number,
});
// MESSAGE
// NOTE: suspend for the same init-order reason as scrubberSlider above.
const Message = defineMessageUnion({
    ClickedToggle: {},
    ClickedSettingsToggle: {},
    ToggledFlatten: { isFlattened: Schema.Boolean },
    CompletedPersistDevToolsState: {},
    ClickedRow: { index: Schema.Number },
    ClickedResume: {},
    ClickedClear: {},
    ClickedFollowLatest: {},
    ClickedScrollToTopPill: {},
    ScrolledMessageList: { scrollTop: Schema.Number },
    CompletedResume: {},
    CompletedClear: {},
    CompletedLockScroll: {},
    CompletedUnlockScroll: {},
    CompletedScrollToTop: {},
    ObservedMobileBreakpoint: { isMobile: Schema.Boolean },
    ReceivedInspectedState: {
        model: Schema.Unknown,
        maybeMessage: Schema.Option(Schema.Unknown),
        changedPaths: Schema.HashSet(Schema.String),
        affectedPaths: Schema.HashSet(Schema.String),
    },
    ToggledTreeNode: { path: Schema.String },
    ClickedCopyPayload: { targetId: Schema.String, payload: Schema.Unknown },
    SucceededCopyPayloadToClipboard: {
        targetId: Schema.String,
        requestId: Schema.Number,
    },
    FailedCopyPayloadToClipboard: {
        targetId: Schema.String,
        requestId: Schema.Number,
    },
    CompletedWaitBeforeHidingCopyIndicator: {
        targetId: Schema.String,
        requestId: Schema.Number,
    },
    TickedScrubFrame: {},
    GotInspectorTabsMessage: { message: Tabs.Message },
    ReceivedStoreUpdate: {
        entries: Schema.Array(DisplayEntry),
        initCommands: Schema.Array(DisplayCommand),
        initMountStarts: Schema.Array(DisplayMount),
        startIndex: Schema.Number,
        isPaused: Schema.Boolean,
        pausedAtIndex: Schema.Number,
    },
    GotSubmodelFilterMessage: { message: Listbox.Message },
    GotScrubberSliderMessage: {
        message: Schema.suspend(() => __foldkitBrandViewResult((Slider.Message), "@foldkit/devtools/overlay.js#anonymous~4")),
    },
});
// HELPERS
const MILLIS_PER_SECOND = 1000;
const MOBILE_BREAKPOINT = 767;
const MOBILE_BREAKPOINT_QUERY = `(max-width: ${MOBILE_BREAKPOINT}px)`;
const TREE_INDENT_PX = 12;
const MAX_PREVIEW_KEYS = 3;
const JSON_INDENT = 2;
const ALL_MESSAGES_VALUE = '';
const DEVTOOLS_STORAGE_KEY = 'foldkit-devtools';
const NO_COMMANDS = [];
const NO_MOUNTS = [];
const formatTimeDelta = (deltaMs) => __foldkitBrandViewResult((Match.value(deltaMs).pipe(Match.when(0, () => __foldkitBrandViewResult(('0ms'), "@foldkit/devtools/overlay.js#anonymous~5")), Match.when(Number.isLessThan(MILLIS_PER_SECOND), ms => __foldkitBrandViewResult((`+${Math.round(ms)}ms`), "@foldkit/devtools/overlay.js#anonymous~6")), Match.orElse(ms => __foldkitBrandViewResult((`+${(ms / MILLIS_PER_SECOND).toFixed(1)}s`), "@foldkit/devtools/overlay.js#anonymous~7")))), "@foldkit/devtools/overlay.js#formatTimeDelta");
const MESSAGE_LIST_SELECTOR = '.message-list';
// NOTE: scrubber slider value space is independent of the store's host
// indices. Slider value 0 represents init; 1..entries.length represents
// positions after each buffered message. Passing pausedAtIndex (a host
// index) straight into setValue, or treating ChangedValue.value as a host
// index in jumpTo, will silently produce wrong navigation. Translate at
// the boundaries via the helpers below.
const hostIndexToSliderValue = (hostIndex, startIndex) => (__foldkitBrandViewResult((hostIndex === INIT_INDEX ? 0 : hostIndex - startIndex + 1), "@foldkit/devtools/overlay.js#hostIndexToSliderValue"));
const sliderValueToHostIndex = (sliderValue, startIndex) => (__foldkitBrandViewResult((sliderValue === 0 ? INIT_INDEX : startIndex + sliderValue - 1), "@foldkit/devtools/overlay.js#sliderValueToHostIndex"));
const SCROLL_FOLLOW_THRESHOLD_PX = 8;
const computeSubmodelTags = (entries) => __foldkitBrandViewResult((pipe(entries, Array.flatMap(({ submodelPath }) => __foldkitBrandViewResult((submodelPath), "@foldkit/devtools/overlay.js#anonymous~8")), Array.dedupe, Array.sort(Order.String))), "@foldkit/devtools/overlay.js#computeSubmodelTags");
const submodelSegmentLabel = (tag) => __foldkitBrandViewResult((pipe(tag, String.replace(/^Got/, ''), String.replace(/Message$/, ''))), "@foldkit/devtools/overlay.js#submodelSegmentLabel");
const formatSubmodelPath = (submodelPath) => __foldkitBrandViewResult((pipe(submodelPath, Array.map(submodelSegmentLabel), Array.join(' › '))), "@foldkit/devtools/overlay.js#formatSubmodelPath");
const toDisplayCommand = (command) => (__foldkitBrandViewResult(({
    name: command.name,
    args: Option.fromNullishOr(command.args),
    maybeSubmodelPath: command.maybeSubmodelPath,
}), "@foldkit/devtools/overlay.js#toDisplayCommand"));
const toDisplayMount = (mount) => (__foldkitBrandViewResult(({
    name: mount.name,
    args: Option.fromNullishOr(mount.args),
}), "@foldkit/devtools/overlay.js#toDisplayMount"));
const toDisplayEntries = ({ entries }) => __foldkitBrandViewResult((Array.map(entries, entry => {
    const { submodelPath, maybeLeafTag } = extractSubmodelInfo(entry.tag, entry.message);
    return __foldkitBrandViewResult(({
        tag: entry.tag,
        submodelPath,
        maybeLeafTag,
        commands: Array.map(entry.commands, toDisplayCommand),
        mountStarts: Array.map(entry.mountStarts, toDisplayMount),
        mountEnds: Array.map(entry.mountEnds, toDisplayMount),
        timestamp: entry.timestamp,
        isModelChanged: entry.isModelChanged,
    }), "@foldkit/devtools/overlay.js#anonymous~9");
})), "@foldkit/devtools/overlay.js#toDisplayEntries");
const toDisplayState = (state) => (__foldkitBrandViewResult(({
    entries: toDisplayEntries(state),
    initCommands: Array.map(state.initCommands, toDisplayCommand),
    initMountStarts: Array.map(state.initMountStarts, toDisplayMount),
    startIndex: state.startIndex,
    isPaused: state.isPaused,
    pausedAtIndex: state.pausedAtIndex,
}), "@foldkit/devtools/overlay.js#toDisplayState"));
const isExpandable = Predicate.isObjectOrArray;
const objectPreview = (value) => __foldkitBrandViewResult((pipe(value, Record.keys, Array.filter(key => __foldkitBrandViewResult((key !== '_tag'), "@foldkit/devtools/overlay.js#anonymous~10")), Array.match({
    onEmpty: () => __foldkitBrandViewResult(('{}'), "@foldkit/devtools/overlay.js#onEmpty"),
    onNonEmpty: keys => {
        const preview = pipe(keys, Array.take(MAX_PREVIEW_KEYS), Array.join(', '));
        return __foldkitBrandViewResult((Array.length(keys) > MAX_PREVIEW_KEYS
            ? `{ ${preview}, … }`
            : `{ ${preview} }`), "@foldkit/devtools/overlay.js#onNonEmpty");
    },
}))), "@foldkit/devtools/overlay.js#objectPreview");
const collapsedPreview = (value) => __foldkitBrandViewResult((Match.value(value).pipe(Match.when(globalThis.Array.isArray, array => __foldkitBrandViewResult((`(${array.length})`), "@foldkit/devtools/overlay.js#anonymous~11")), Match.when(Predicate.isObject, objectPreview), Match.orElse(() => __foldkitBrandViewResult((''), "@foldkit/devtools/overlay.js#anonymous~12")))), "@foldkit/devtools/overlay.js#collapsedPreview");
const serializePayload = (value) => __foldkitBrandViewResult((Effect.try({
    try: () => {
        const serialized = JSON.stringify(toInspectableValue(value), null, JSON_INDENT);
        if (serialized === undefined) {
            throw new Error('Payload cannot be represented as JSON');
        }
        return __foldkitBrandViewResult((serialized), "@foldkit/devtools/overlay.js#try");
    },
    catch: () => __foldkitBrandViewResult((new Error('Failed to serialize payload')), "@foldkit/devtools/overlay.js#catch"),
})), "@foldkit/devtools/overlay.js#serializePayload");
const taggedPayload = (name, args) => __foldkitBrandViewResult((Option.match(args, {
    onNone: () => (__foldkitBrandViewResult(({ _tag: name }), "@foldkit/devtools/overlay.js#onNone")),
    onSome: argsValue => (__foldkitBrandViewResult(({ ...argsValue, _tag: name }), "@foldkit/devtools/overlay.js#onSome")),
})), "@foldkit/devtools/overlay.js#taggedPayload");
const foldInspectorTabsOutMessage = Tabs.OutMessage.match({
    Selected: ({ value }) => __foldkitBrandViewResult((model => (__foldkitBrandViewResult(({
        model: modifyFields(model, { activeInspectorTab: () => __foldkitBrandViewResult((value), "@foldkit/devtools/overlay.js#activeInspectorTab") }),
    }), "@foldkit/devtools/overlay.js#anonymous~13"))), "@foldkit/devtools/overlay.js#Selected"),
});
const foldInspectorTabs = Update.foldChild({
    update: InspectorTabs.update,
    read: (model) => __foldkitBrandViewResult((Option.some(model.inspectorTabs)), "@foldkit/devtools/overlay.js#read"),
    write: (model, nextInspectorTabs) => __foldkitBrandViewResult((modifyFields(model, { inspectorTabs: () => __foldkitBrandViewResult((nextInspectorTabs), "@foldkit/devtools/overlay.js#inspectorTabs") })), "@foldkit/devtools/overlay.js#write"),
    toParentMessage: message => __foldkitBrandViewResult((Message.GotInspectorTabsMessage({ message })), "@foldkit/devtools/overlay.js#toParentMessage"),
    foldOutMessage: foldInspectorTabsOutMessage,
});
const foldSubmodelFilterOutMessage = Listbox.OutMessage.match({
    Selected: ({ value }) => __foldkitBrandViewResult((model => (__foldkitBrandViewResult(({
        model: modifyFields(model, {
            maybeSubmodelFilter: () => __foldkitBrandViewResult((Option.liftPredicate(value, String.isNonEmpty)), "@foldkit/devtools/overlay.js#maybeSubmodelFilter"),
        }),
    }), "@foldkit/devtools/overlay.js#anonymous~14"))), "@foldkit/devtools/overlay.js#Selected~2"),
});
const foldSubmodelFilter = Update.foldChild({
    update: SubmodelFilterListbox.update,
    read: (model) => __foldkitBrandViewResult((Option.some(model.submodelFilterListbox)), "@foldkit/devtools/overlay.js#read~2"),
    write: (model, nextSubmodelFilterListbox) => __foldkitBrandViewResult((modifyFields(model, {
        submodelFilterListbox: () => __foldkitBrandViewResult((nextSubmodelFilterListbox), "@foldkit/devtools/overlay.js#submodelFilterListbox"),
    })), "@foldkit/devtools/overlay.js#write~2"),
    toParentMessage: message => __foldkitBrandViewResult((Message.GotSubmodelFilterMessage({ message })), "@foldkit/devtools/overlay.js#toParentMessage~2"),
    foldOutMessage: foldSubmodelFilterOutMessage,
});
// NOTE: Pointer Messages update the thumb immediately, but jumping to and
// inspecting the corresponding state is expensive. Keep only the latest host
// index until TickedScrubFrame flushes one navigation on the next frame.
const foldScrubberSliderOutMessage = Slider.OutMessage.match({
    ChangedValue: ({ value }) => __foldkitBrandViewResult((model => (__foldkitBrandViewResult(({
        model: modifyFields(model, {
            scrubberValue: () => __foldkitBrandViewResult((value), "@foldkit/devtools/overlay.js#scrubberValue"),
            maybePendingScrubIndex: () => __foldkitBrandViewResult((Option.some(sliderValueToHostIndex(value, model.startIndex))), "@foldkit/devtools/overlay.js#maybePendingScrubIndex"),
        }),
    }), "@foldkit/devtools/overlay.js#anonymous~15"))), "@foldkit/devtools/overlay.js#ChangedValue"),
});
const foldScrubberSlider = Update.foldChild({
    update: Slider.update,
    read: (model) => __foldkitBrandViewResult((Option.some(model.scrubberSlider)), "@foldkit/devtools/overlay.js#read~3"),
    write: (model, nextScrubberSlider) => __foldkitBrandViewResult((modifyFields(model, { scrubberSlider: () => __foldkitBrandViewResult((nextScrubberSlider), "@foldkit/devtools/overlay.js#scrubberSlider") })), "@foldkit/devtools/overlay.js#write~3"),
    toParentMessage: message => __foldkitBrandViewResult((Message.GotScrubberSliderMessage({ message })), "@foldkit/devtools/overlay.js#toParentMessage~3"),
    foldOutMessage: foldScrubberSliderOutMessage,
});
class StoreService extends Context.Service()('foldkit/DevToolsStore') {
}
class ShadowRootService extends Context.Service()('foldkit/DevToolsShadowRoot') {
}
export const LockScroll = Command.define('LockScroll', {
    messages: [Message.CompletedLockScroll],
    execute: lockScroll.pipe(Effect.as(Message.CompletedLockScroll())),
});
export const UnlockScroll = Command.define('UnlockScroll', {
    messages: [Message.CompletedUnlockScroll],
    execute: unlockScroll.pipe(Effect.as(Message.CompletedUnlockScroll())),
});
const maybeToggleScrollLock = (isEnabled, shouldLock) => __foldkitBrandViewResult((OptionExt.when(isEnabled, shouldLock ? LockScroll() : UnlockScroll())), "@foldkit/devtools/overlay.js#maybeToggleScrollLock");
const maybeLockScroll = (isOpen, isMobile) => __foldkitBrandViewResult((OptionExt.when(isOpen && isMobile, LockScroll())), "@foldkit/devtools/overlay.js#maybeLockScroll");
const DevToolsPersistedState = Schema.Struct({
    isOpen: Schema.Boolean.pipe(Schema.withDecodingDefault(Effect.succeed(false))),
    isFlattened: Schema.Boolean.pipe(Schema.withDecodingDefault(Effect.succeed(false))),
});
const DevToolsPersistedStateJson = Schema.fromJsonString(DevToolsPersistedState);
const DEFAULT_PERSISTED_STATE = {
    isOpen: false,
    isFlattened: false,
};
const readPersistedState = Effect.gen(function* () {
    const store = yield* KeyValueStore.KeyValueStore;
    const json = yield* Effect.fromOption(Option.fromNullishOr(yield* store.get(DEVTOOLS_STORAGE_KEY)));
    return __foldkitBrandViewResult((yield* Schema.decodeEffect(DevToolsPersistedStateJson)(json)), "@foldkit/devtools/overlay.js#anonymous~16");
}).pipe(Effect.catch(() => __foldkitBrandViewResult((Effect.succeed(DEFAULT_PERSISTED_STATE)), "@foldkit/devtools/overlay.js#anonymous~17")), Effect.provide(BrowserKeyValueStore.layerLocalStorage));
export const PersistDevToolsState = Command.define('PersistDevToolsState', {
    args: { isOpen: Schema.Boolean, isFlattened: Schema.Boolean },
    messages: [Message.CompletedPersistDevToolsState],
    execute: ({ isOpen, isFlattened }) => __foldkitBrandViewResult((Effect.gen(function* () {
        const store = yield* KeyValueStore.KeyValueStore;
        const json = yield* Schema.encodeEffect(DevToolsPersistedStateJson)({
            isOpen,
            isFlattened,
        });
        yield* store.set(DEVTOOLS_STORAGE_KEY, json);
        return __foldkitBrandViewResult((Message.CompletedPersistDevToolsState()), "@foldkit/devtools/overlay.js#anonymous~18");
    }).pipe(Effect.catch(() => __foldkitBrandViewResult((Effect.succeed(Message.CompletedPersistDevToolsState())), "@foldkit/devtools/overlay.js#anonymous~19")), Effect.provide(BrowserKeyValueStore.layerLocalStorage))), "@foldkit/devtools/overlay.js#execute"),
});
const buildInspectionFromModel = (index, model) => __foldkitBrandViewResult((Effect.gen(function* () {
    const store = yield* StoreService;
    const maybeMessage = yield* store.getMessageAtIndex(index);
    const diff = yield* store.getDiffAtIndex(index);
    return __foldkitBrandViewResult((Message.ReceivedInspectedState({ model, maybeMessage, ...diff })), "@foldkit/devtools/overlay.js#anonymous~20");
})), "@foldkit/devtools/overlay.js#buildInspectionFromModel");
const buildInspectionEffect = (index) => __foldkitBrandViewResult((Effect.gen(function* () {
    const store = yield* StoreService;
    const model = yield* store.getModelAtIndex(index);
    return __foldkitBrandViewResult((yield* buildInspectionFromModel(index, model)), "@foldkit/devtools/overlay.js#anonymous~21");
})), "@foldkit/devtools/overlay.js#buildInspectionEffect");
// NOTE: jump and inspect both need the model at `index`. Resolving it twice
// (once to render the host, once to feed the inspector) replays the segment
// from the nearest keyframe twice for a mid-segment jump. `store.jumpTo`
// returns the model it resolved so the inspector reuses that single
// resolution. Inspect-only navigation (no host pause) still uses
// `InspectState`, which resolves once on its own.
export const JumpToAndInspect = Command.define('JumpToAndInspect', {
    args: { index: Schema.Number },
    messages: [Message.ReceivedInspectedState],
    execute: ({ index }) => __foldkitBrandViewResult((Effect.gen(function* () {
        const store = yield* StoreService;
        const model = yield* store.jumpTo(index);
        return __foldkitBrandViewResult((yield* buildInspectionFromModel(index, model)), "@foldkit/devtools/overlay.js#anonymous~22");
    })), "@foldkit/devtools/overlay.js#execute~2"),
});
export const InspectState = Command.define('InspectState', {
    args: { index: Schema.Number },
    messages: [Message.ReceivedInspectedState],
    execute: ({ index }) => __foldkitBrandViewResult((buildInspectionEffect(index)), "@foldkit/devtools/overlay.js#execute~3"),
});
export const InspectLatest = Command.define('InspectLatest', {
    messages: [Message.ReceivedInspectedState],
    execute: Effect.gen(function* () {
        const store = yield* StoreService;
        const state = yield* SubscriptionRef.get(store.stateRef);
        return __foldkitBrandViewResult((yield* buildInspectionEffect(latestEntryIndex(state))), "@foldkit/devtools/overlay.js#anonymous~23");
    }),
});
export const Resume = Command.define('Resume', {
    messages: [Message.CompletedResume],
    execute: Effect.gen(function* () {
        const store = yield* StoreService;
        yield* store.resume;
        return __foldkitBrandViewResult((Message.CompletedResume()), "@foldkit/devtools/overlay.js#anonymous~24");
    }),
});
export const Clear = Command.define('Clear', {
    messages: [Message.CompletedClear],
    execute: Effect.gen(function* () {
        const store = yield* StoreService;
        yield* store.clear;
        return __foldkitBrandViewResult((Message.CompletedClear()), "@foldkit/devtools/overlay.js#anonymous~25");
    }),
});
export const CopyPayloadToClipboard = Command.define('CopyPayloadToClipboard', {
    args: {
        targetId: Schema.String,
        requestId: Schema.Number,
        payload: Schema.Unknown,
    },
    messages: [
        Message.SucceededCopyPayloadToClipboard,
        Message.FailedCopyPayloadToClipboard,
    ],
    execute: ({ targetId, requestId, payload }) => __foldkitBrandViewResult((Effect.gen(function* () {
        const text = yield* serializePayload(payload);
        yield* Effect.tryPromise({
            try: () => __foldkitBrandViewResult((navigator.clipboard.writeText(text)), "@foldkit/devtools/overlay.js#try~2"),
            catch: () => __foldkitBrandViewResult((new Error('Failed to copy payload to clipboard')), "@foldkit/devtools/overlay.js#catch~2"),
        });
        return __foldkitBrandViewResult((Message.SucceededCopyPayloadToClipboard({ targetId, requestId })), "@foldkit/devtools/overlay.js#anonymous~26");
    }).pipe(Effect.catch(() => __foldkitBrandViewResult((Effect.succeed(Message.FailedCopyPayloadToClipboard({ targetId, requestId }))), "@foldkit/devtools/overlay.js#anonymous~27")))), "@foldkit/devtools/overlay.js#execute~4"),
});
const COPY_INDICATOR_DURATION = '1 second';
export const WaitBeforeHidingCopyIndicator = Command.define('WaitBeforeHidingCopyIndicator', {
    args: { targetId: Schema.String, requestId: Schema.Number },
    messages: [Message.CompletedWaitBeforeHidingCopyIndicator],
    execute: ({ targetId, requestId }) => __foldkitBrandViewResult((Effect.sleep(COPY_INDICATOR_DURATION).pipe(Effect.as(Message.CompletedWaitBeforeHidingCopyIndicator({
        targetId,
        requestId,
    })))), "@foldkit/devtools/overlay.js#execute~5"),
});
export const ScrollToTop = Command.define('ScrollToTop', {
    messages: [Message.CompletedScrollToTop],
    execute: Effect.gen(function* () {
        const shadow = yield* ShadowRootService;
        const messageList = shadow.querySelector(MESSAGE_LIST_SELECTOR);
        if (messageList instanceof HTMLElement) {
            messageList.scrollTop = 0;
        }
        return __foldkitBrandViewResult((Message.CompletedScrollToTop()), "@foldkit/devtools/overlay.js#anonymous~28");
    }),
});
const makeUpdate = (store, shadow, mode) => {
    const provideContext = (effect) => __foldkitBrandViewResult((effect.pipe(Effect.provideService(StoreService, store), Effect.provideService(ShadowRootService, shadow))), "@foldkit/devtools/overlay.js#provideContext");
    const inspectLatest = Command.mapEffect(InspectLatest(), provideContext);
    const resume = Command.mapEffect(Resume(), provideContext);
    const clear = Command.mapEffect(Clear(), provideContext);
    const scrollToTop = Command.mapEffect(ScrollToTop(), provideContext);
    const jumpToAndInspect = (index) => __foldkitBrandViewResult((Command.mapEffect(JumpToAndInspect({ index }), provideContext)), "@foldkit/devtools/overlay.js#jumpToAndInspect");
    const inspectState = (index) => __foldkitBrandViewResult((Command.mapEffect(InspectState({ index }), provideContext)), "@foldkit/devtools/overlay.js#inspectState");
    return __foldkitBrandViewResult(((model, message) => __foldkitBrandViewResult((Message.match(message, {
        ClickedToggle: () => {
            const nextIsOpen = !model.isOpen;
            return __foldkitBrandViewResult(({
                model: modifyFields(model, { isOpen: () => __foldkitBrandViewResult((nextIsOpen), "@foldkit/devtools/overlay.js#isOpen") }),
                commands: [
                    ...Option.toArray(maybeToggleScrollLock(model.isMobile, nextIsOpen)),
                    PersistDevToolsState({
                        isOpen: nextIsOpen,
                        isFlattened: model.isFlattened,
                    }),
                ],
            }), "@foldkit/devtools/overlay.js#ClickedToggle");
        },
        ClickedSettingsToggle: () => (__foldkitBrandViewResult(({
            model: modifyFields(model, {
                screen: currentScreen => __foldkitBrandViewResult((Match.value(currentScreen).pipe(Match.withReturnType(), Match.when('Messages', () => __foldkitBrandViewResult(('Settings'), "@foldkit/devtools/overlay.js#anonymous~30")), Match.when('Settings', () => __foldkitBrandViewResult(('Messages'), "@foldkit/devtools/overlay.js#anonymous~31")), Match.exhaustive)), "@foldkit/devtools/overlay.js#screen"),
            }),
        }), "@foldkit/devtools/overlay.js#ClickedSettingsToggle")),
        ToggledFlatten: ({ isFlattened }) => (__foldkitBrandViewResult(({
            model: modifyFields(model, { isFlattened: () => __foldkitBrandViewResult((isFlattened), "@foldkit/devtools/overlay.js#isFlattened") }),
            commands: [PersistDevToolsState({ isOpen: model.isOpen, isFlattened })],
        }), "@foldkit/devtools/overlay.js#ToggledFlatten")),
        ObservedMobileBreakpoint: ({ isMobile }) => {
            if (isMobile === model.isMobile) {
                return __foldkitBrandViewResult(({ model }), "@foldkit/devtools/overlay.js#ObservedMobileBreakpoint");
            }
            return __foldkitBrandViewResult(({
                model: modifyFields(model, { isMobile: () => __foldkitBrandViewResult((isMobile), "@foldkit/devtools/overlay.js#isMobile") }),
                commands: Option.toArray(maybeToggleScrollLock(model.isOpen, isMobile)),
            }), "@foldkit/devtools/overlay.js#ObservedMobileBreakpoint");
        },
        ClickedRow: ({ index }) => __foldkitBrandViewResult((Match.value(mode).pipe(Match.withReturnType(), Match.when('TimeTravel', () => (__foldkitBrandViewResult(({
            model,
            commands: [jumpToAndInspect(index)],
        }), "@foldkit/devtools/overlay.js#anonymous~32"))), Match.when('Inspect', () => (__foldkitBrandViewResult(({
            model: modifyFields(model, {
                selectedIndex: () => __foldkitBrandViewResult((index), "@foldkit/devtools/overlay.js#selectedIndex"),
                isFollowingLatest: () => __foldkitBrandViewResult((false), "@foldkit/devtools/overlay.js#isFollowingLatest"),
            }),
            commands: [inspectState(index)],
        }), "@foldkit/devtools/overlay.js#anonymous~33"))), Match.exhaustive)), "@foldkit/devtools/overlay.js#ClickedRow"),
        ClickedResume: () => (__foldkitBrandViewResult(({
            model: modifyFields(model, {
                isFollowingTop: () => __foldkitBrandViewResult((true), "@foldkit/devtools/overlay.js#isFollowingTop"),
                expandedPaths: () => __foldkitBrandViewResult((HashSet.empty()), "@foldkit/devtools/overlay.js#expandedPaths"),
                changedPaths: () => __foldkitBrandViewResult((HashSet.empty()), "@foldkit/devtools/overlay.js#changedPaths"),
                affectedPaths: () => __foldkitBrandViewResult((HashSet.empty()), "@foldkit/devtools/overlay.js#affectedPaths"),
            }),
            commands: [resume, inspectLatest, scrollToTop],
        }), "@foldkit/devtools/overlay.js#ClickedResume")),
        ClickedClear: () => (__foldkitBrandViewResult(({
            model: modifyFields(model, {
                selectedIndex: () => __foldkitBrandViewResult((INIT_INDEX), "@foldkit/devtools/overlay.js#selectedIndex~2"),
                isFollowingLatest: () => __foldkitBrandViewResult((true), "@foldkit/devtools/overlay.js#isFollowingLatest~2"),
                isFollowingTop: () => __foldkitBrandViewResult((true), "@foldkit/devtools/overlay.js#isFollowingTop~2"),
                maybeSubmodelFilter: () => __foldkitBrandViewResult((Option.none()), "@foldkit/devtools/overlay.js#maybeSubmodelFilter~2"),
                expandedPaths: () => __foldkitBrandViewResult((HashSet.empty()), "@foldkit/devtools/overlay.js#expandedPaths~2"),
                changedPaths: () => __foldkitBrandViewResult((HashSet.empty()), "@foldkit/devtools/overlay.js#changedPaths~2"),
                affectedPaths: () => __foldkitBrandViewResult((HashSet.empty()), "@foldkit/devtools/overlay.js#affectedPaths~2"),
                copyStates: () => __foldkitBrandViewResult((HashMap.empty()), "@foldkit/devtools/overlay.js#copyStates"),
            }),
            commands: [clear, inspectLatest, scrollToTop],
        }), "@foldkit/devtools/overlay.js#ClickedClear")),
        ClickedFollowLatest: () => {
            const latestIndex = Array.match(model.entries, {
                onEmpty: () => __foldkitBrandViewResult((INIT_INDEX), "@foldkit/devtools/overlay.js#onEmpty~2"),
                onNonEmpty: () => __foldkitBrandViewResult((model.startIndex + model.entries.length - 1), "@foldkit/devtools/overlay.js#onNonEmpty~2"),
            });
            return __foldkitBrandViewResult(({
                model: modifyFields(model, {
                    selectedIndex: () => __foldkitBrandViewResult((latestIndex), "@foldkit/devtools/overlay.js#selectedIndex~3"),
                    isFollowingLatest: () => __foldkitBrandViewResult((true), "@foldkit/devtools/overlay.js#isFollowingLatest~3"),
                    isFollowingTop: () => __foldkitBrandViewResult((true), "@foldkit/devtools/overlay.js#isFollowingTop~3"),
                    expandedPaths: () => __foldkitBrandViewResult((HashSet.empty()), "@foldkit/devtools/overlay.js#expandedPaths~3"),
                    changedPaths: () => __foldkitBrandViewResult((HashSet.empty()), "@foldkit/devtools/overlay.js#changedPaths~3"),
                    affectedPaths: () => __foldkitBrandViewResult((HashSet.empty()), "@foldkit/devtools/overlay.js#affectedPaths~3"),
                }),
                commands: [inspectLatest, scrollToTop],
            }), "@foldkit/devtools/overlay.js#ClickedFollowLatest");
        },
        ClickedScrollToTopPill: () => (__foldkitBrandViewResult(({
            model: modifyFields(model, {
                isFollowingTop: () => __foldkitBrandViewResult((true), "@foldkit/devtools/overlay.js#isFollowingTop~4"),
            }),
            commands: [scrollToTop],
        }), "@foldkit/devtools/overlay.js#ClickedScrollToTopPill")),
        ScrolledMessageList: ({ scrollTop }) => {
            const isAtTop = scrollTop <= SCROLL_FOLLOW_THRESHOLD_PX;
            return __foldkitBrandViewResult((isAtTop === model.isFollowingTop
                ? { model }
                : { model: modifyFields(model, { isFollowingTop: () => __foldkitBrandViewResult((isAtTop), "@foldkit/devtools/overlay.js#isFollowingTop~5") }) }), "@foldkit/devtools/overlay.js#ScrolledMessageList");
        },
        ReceivedInspectedState: ({ model: inspectedModel, maybeMessage, changedPaths, affectedPaths, }) => (__foldkitBrandViewResult(({
            model: modifyFields(model, {
                maybeInspectedModel: () => __foldkitBrandViewResult((Option.some(inspectedModel)), "@foldkit/devtools/overlay.js#maybeInspectedModel"),
                maybeInspectedMessage: () => __foldkitBrandViewResult((maybeMessage), "@foldkit/devtools/overlay.js#maybeInspectedMessage"),
                changedPaths: () => __foldkitBrandViewResult((changedPaths), "@foldkit/devtools/overlay.js#changedPaths~4"),
                affectedPaths: () => __foldkitBrandViewResult((affectedPaths), "@foldkit/devtools/overlay.js#affectedPaths~4"),
            }),
        }), "@foldkit/devtools/overlay.js#ReceivedInspectedState")),
        GotInspectorTabsMessage: ({ message: tabsMessage }) => __foldkitBrandViewResult((foldInspectorTabs(model, tabsMessage)), "@foldkit/devtools/overlay.js#GotInspectorTabsMessage"),
        ToggledTreeNode: ({ path }) => (__foldkitBrandViewResult(({
            model: modifyFields(model, {
                expandedPaths: paths => __foldkitBrandViewResult((HashSet.has(paths, path)
                    ? HashSet.remove(paths, path)
                    : HashSet.add(paths, path)), "@foldkit/devtools/overlay.js#expandedPaths~4"),
            }),
        }), "@foldkit/devtools/overlay.js#ToggledTreeNode")),
        ClickedCopyPayload: ({ targetId, payload }) => {
            if (Option.isSome(HashMap.get(model.copyStates, targetId))) {
                return __foldkitBrandViewResult(({ model }), "@foldkit/devtools/overlay.js#ClickedCopyPayload");
            }
            const requestId = model.nextCopyRequestId;
            return __foldkitBrandViewResult(({
                model: modifyFields(model, {
                    copyStates: states => __foldkitBrandViewResult((HashMap.set(states, targetId, CopyState.Copying({ requestId }))), "@foldkit/devtools/overlay.js#copyStates~2"),
                    nextCopyRequestId: current => __foldkitBrandViewResult((current + 1), "@foldkit/devtools/overlay.js#nextCopyRequestId"),
                }),
                commands: [CopyPayloadToClipboard({ targetId, requestId, payload })],
            }), "@foldkit/devtools/overlay.js#ClickedCopyPayload");
        },
        ReceivedStoreUpdate: ({ entries, initCommands, initMountStarts, startIndex, isPaused, pausedAtIndex, }) => {
            const shouldFollowSelection = Match.value(mode).pipe(Match.when('TimeTravel', () => __foldkitBrandViewResult((!isPaused), "@foldkit/devtools/overlay.js#anonymous~34")), Match.when('Inspect', () => __foldkitBrandViewResult((model.isFollowingLatest), "@foldkit/devtools/overlay.js#anonymous~35")), Match.exhaustive);
            const shouldFollowScroll = Match.value(mode).pipe(Match.when('TimeTravel', () => __foldkitBrandViewResult((!isPaused && model.isFollowingTop), "@foldkit/devtools/overlay.js#anonymous~36")), Match.when('Inspect', () => __foldkitBrandViewResult((model.isFollowingTop), "@foldkit/devtools/overlay.js#anonymous~37")), Match.exhaustive);
            const latestIndex = Array.match(entries, {
                onEmpty: () => __foldkitBrandViewResult((INIT_INDEX), "@foldkit/devtools/overlay.js#onEmpty~3"),
                onNonEmpty: () => __foldkitBrandViewResult((startIndex + entries.length - 1), "@foldkit/devtools/overlay.js#onNonEmpty~3"),
            });
            const nextSubmodelTags = computeSubmodelTags(entries);
            const isFilterStale = Option.exists(model.maybeSubmodelFilter, filterTag => __foldkitBrandViewResult((!Array.contains(nextSubmodelTags, filterTag)), "@foldkit/devtools/overlay.js#anonymous~38"));
            const sliderMax = entries.length;
            const targetSliderValue = isPaused
                ? hostIndexToSliderValue(pausedAtIndex, startIndex)
                : sliderMax;
            return __foldkitBrandViewResult(({
                model: modifyFields(model, {
                    entries: () => __foldkitBrandViewResult((entries), "@foldkit/devtools/overlay.js#entries"),
                    initCommands: () => __foldkitBrandViewResult((initCommands), "@foldkit/devtools/overlay.js#initCommands"),
                    initMountStarts: () => __foldkitBrandViewResult((initMountStarts), "@foldkit/devtools/overlay.js#initMountStarts"),
                    startIndex: () => __foldkitBrandViewResult((startIndex), "@foldkit/devtools/overlay.js#startIndex"),
                    isPaused: () => __foldkitBrandViewResult((isPaused), "@foldkit/devtools/overlay.js#isPaused"),
                    pausedAtIndex: () => __foldkitBrandViewResult((pausedAtIndex), "@foldkit/devtools/overlay.js#pausedAtIndex"),
                    submodelTags: () => __foldkitBrandViewResult((nextSubmodelTags), "@foldkit/devtools/overlay.js#submodelTags"),
                    maybeSubmodelFilter: current => __foldkitBrandViewResult((isFilterStale ? Option.none() : current), "@foldkit/devtools/overlay.js#maybeSubmodelFilter~3"),
                    selectedIndex: current => __foldkitBrandViewResult((shouldFollowSelection ? latestIndex : current), "@foldkit/devtools/overlay.js#selectedIndex~4"),
                    scrubberSlider: current => __foldkitBrandViewResult((Slider.reflectRange(current, { min: 0, max: sliderMax })), "@foldkit/devtools/overlay.js#scrubberSlider~2"),
                    scrubberValue: current => __foldkitBrandViewResult((Match.value(model.scrubberSlider.dragState).pipe(Match.tag('Dragging', () => __foldkitBrandViewResult((Slider.snapAndClamp(current, 0, sliderMax, 1)), "@foldkit/devtools/overlay.js#anonymous~39")), Match.orElse(() => __foldkitBrandViewResult((Slider.snapAndClamp(targetSliderValue, 0, sliderMax, 1)), "@foldkit/devtools/overlay.js#anonymous~40")))), "@foldkit/devtools/overlay.js#scrubberValue~2"),
                }),
                commands: [
                    ...(shouldFollowSelection ? [inspectLatest] : []),
                    ...(shouldFollowScroll ? [scrollToTop] : []),
                ],
            }), "@foldkit/devtools/overlay.js#ReceivedStoreUpdate");
        },
        GotSubmodelFilterMessage: ({ message: listboxMessage }) => __foldkitBrandViewResult((foldSubmodelFilter(model, listboxMessage)), "@foldkit/devtools/overlay.js#GotSubmodelFilterMessage"),
        GotScrubberSliderMessage: ({ message: sliderMessage }) => __foldkitBrandViewResult((foldScrubberSlider(model, sliderMessage)), "@foldkit/devtools/overlay.js#GotScrubberSliderMessage"),
        TickedScrubFrame: () => __foldkitBrandViewResult((Option.match(model.maybePendingScrubIndex, {
            onNone: () => (__foldkitBrandViewResult(({ model }), "@foldkit/devtools/overlay.js#onNone~2")),
            onSome: (hostIndex) => (__foldkitBrandViewResult(({
                model: modifyFields(model, {
                    maybePendingScrubIndex: () => __foldkitBrandViewResult((Option.none()), "@foldkit/devtools/overlay.js#maybePendingScrubIndex~2"),
                }),
                commands: [jumpToAndInspect(hostIndex)],
            }), "@foldkit/devtools/overlay.js#onSome~2")),
        })), "@foldkit/devtools/overlay.js#TickedScrubFrame"),
        CompletedResume: () => (__foldkitBrandViewResult(({ model }), "@foldkit/devtools/overlay.js#CompletedResume")),
        CompletedClear: () => (__foldkitBrandViewResult(({ model }), "@foldkit/devtools/overlay.js#CompletedClear")),
        CompletedPersistDevToolsState: () => (__foldkitBrandViewResult(({ model }), "@foldkit/devtools/overlay.js#CompletedPersistDevToolsState")),
        CompletedLockScroll: () => (__foldkitBrandViewResult(({ model }), "@foldkit/devtools/overlay.js#CompletedLockScroll")),
        CompletedUnlockScroll: () => (__foldkitBrandViewResult(({ model }), "@foldkit/devtools/overlay.js#CompletedUnlockScroll")),
        CompletedScrollToTop: () => (__foldkitBrandViewResult(({ model }), "@foldkit/devtools/overlay.js#CompletedScrollToTop")),
        SucceededCopyPayloadToClipboard: ({ targetId, requestId }) => __foldkitBrandViewResult((Option.exists(HashMap.get(model.copyStates, targetId), state => __foldkitBrandViewResult((state._tag === 'Copying' && state.requestId === requestId), "@foldkit/devtools/overlay.js#anonymous~41"))
            ? {
                model: modifyFields(model, {
                    copyStates: states => __foldkitBrandViewResult((HashMap.set(states, targetId, CopyState.Copied({ requestId }))), "@foldkit/devtools/overlay.js#copyStates~3"),
                }),
                commands: [
                    WaitBeforeHidingCopyIndicator({ targetId, requestId }),
                ],
            }
            : { model }), "@foldkit/devtools/overlay.js#SucceededCopyPayloadToClipboard"),
        FailedCopyPayloadToClipboard: ({ targetId, requestId }) => (__foldkitBrandViewResult(({
            model: Option.exists(HashMap.get(model.copyStates, targetId), state => __foldkitBrandViewResult((state._tag === 'Copying' && state.requestId === requestId), "@foldkit/devtools/overlay.js#anonymous~42"))
                ? modifyFields(model, { copyStates: HashMap.remove(targetId) })
                : model,
        }), "@foldkit/devtools/overlay.js#FailedCopyPayloadToClipboard")),
        CompletedWaitBeforeHidingCopyIndicator: ({ targetId, requestId }) => (__foldkitBrandViewResult(({
            model: Option.exists(HashMap.get(model.copyStates, targetId), state => __foldkitBrandViewResult((state._tag === 'Copied' && state.requestId === requestId), "@foldkit/devtools/overlay.js#anonymous~43"))
                ? modifyFields(model, {
                    copyStates: HashMap.remove(targetId),
                })
                : model,
        }), "@foldkit/devtools/overlay.js#CompletedWaitBeforeHidingCopyIndicator")),
    })), "@foldkit/devtools/overlay.js#anonymous~29")), "@foldkit/devtools/overlay.js#makeUpdate");
};
// SUBSCRIPTION
const makeOverlaySubscriptions = (store, shadow) => {
    const sliderSubscriptions = Slider.subscriptionsForRoot(() => __foldkitBrandViewResult((shadow), "@foldkit/devtools/overlay.js#anonymous~44"));
    const scrubberSubscriptions = Subscription.lift({
        scrubberPointer: sliderSubscriptions.dragPointer,
        scrubberEscape: sliderSubscriptions.dragEscape,
    })({
        read: model => __foldkitBrandViewResult((Option.some(model.scrubberSlider)), "@foldkit/devtools/overlay.js#read~4"),
        toParentMessage: message => __foldkitBrandViewResult((Message.GotScrubberSliderMessage({ message })), "@foldkit/devtools/overlay.js#toParentMessage~4"),
    });
    const ownSubscriptions = Subscription.make()(_entry => (__foldkitBrandViewResult(({
        scrubFrame: Subscription.animationFrameEntry({
            isActive: model => __foldkitBrandViewResult((Option.isSome(model.maybePendingScrubIndex)), "@foldkit/devtools/overlay.js#isActive"),
            toMessage: () => __foldkitBrandViewResult((Message.TickedScrubFrame()), "@foldkit/devtools/overlay.js#toMessage"),
        }),
        storeUpdates: Subscription.persistentEntry(SubscriptionRef.changes(store.stateRef).pipe(Stream.map(state => __foldkitBrandViewResult((Message.ReceivedStoreUpdate(toDisplayState(state))), "@foldkit/devtools/overlay.js#anonymous~46")))),
        mobileBreakpoint: Subscription.persistentEntry(Dom.streamFromMediaQuery({
            query: MOBILE_BREAKPOINT_QUERY,
            mapMatches: isMobile => __foldkitBrandViewResult((Message.ObservedMobileBreakpoint({ isMobile })), "@foldkit/devtools/overlay.js#mapMatches"),
        })),
    }), "@foldkit/devtools/overlay.js#anonymous~45")));
    return __foldkitBrandViewResult((Subscription.aggregate(ownSubscriptions, scrubberSubscriptions)), "@foldkit/devtools/overlay.js#makeOverlaySubscriptions");
};
// VIEW
const indexClass = 'text-2xs text-dt-muted font-mono min-w-5';
const headerButtonClass = 'dt-header-button bg-transparent border-none text-dt-muted cursor-pointer text-base font-mono transition-colors';
const ROW_BASE = 'dt-row flex items-center py-1 px-1 cursor-pointer gap-1.5 transition-colors border-b';
const BADGE_POSITION_CLASS = {
    BottomRight: 'dt-pos-br',
    BottomLeft: 'dt-pos-bl',
    TopRight: 'dt-pos-tr',
    TopLeft: 'dt-pos-tl',
};
const PANEL_POSITION_CLASS = {
    BottomRight: 'dt-panel-br',
    BottomLeft: 'dt-panel-bl',
    TopRight: 'dt-panel-tr',
    TopLeft: 'dt-panel-tl',
};
// NOTE: the builder arrives with the first render, so the helper closures
// (and their createLazy slots) are built once on that render and reused.
//
// Required, not just an optimization. `resolveOrCache` compares
// `previousEntry.fn === fn`, so rebuilding the helpers each render would miss
// every memo on every render. Hoisting only the lazy slots out does not help;
// the closures themselves have to be reference-stable.
//
// Safe despite the "thread `h`, never store it" rule because the overlay owns
// its own root frame and the builder is the runtime's process-wide singleton,
// so the captured object is the one every later render would hand back.
const makeView = (position, mode, shadow, maybeBanner) => {
    let viewWithBuilder;
    return __foldkitBrandViewResult(((model, h) => {
        viewWithBuilder ??= buildOverlayView(position, mode, shadow, maybeBanner, h);
        return __foldkitBrandViewResult((viewWithBuilder(model)), "@foldkit/devtools/overlay.js#anonymous~47");
    }), "@foldkit/devtools/overlay.js#makeView");
};
const buildOverlayView = (position, mode, shadow, maybeBanner, h) => {
    const lazyTreeNode = createKeyedLazy();
    const lazyMessageRow = createKeyedLazy();
    const lazyTabContent = createKeyedLazy();
    const lazyMessageList = createLazy();
    // JSON TREE
    const leafSpan = (className, text) => __foldkitBrandViewResult((h.span([h.Class(className)], [text])), "@foldkit/devtools/overlay.js#leafSpan");
    const leafValueView = (value) => __foldkitBrandViewResult((Match.value(value).pipe(Match.when(Predicate.isNull, () => __foldkitBrandViewResult((leafSpan('json-null italic', 'null')), "@foldkit/devtools/overlay.js#anonymous~48")), Match.when(Predicate.isUndefined, () => __foldkitBrandViewResult((leafSpan('json-null italic', 'undefined')), "@foldkit/devtools/overlay.js#anonymous~49")), Match.when(Predicate.isString, stringValue => __foldkitBrandViewResult((leafSpan('json-string', `"${stringValue}"`)), "@foldkit/devtools/overlay.js#anonymous~50")), Match.when(Predicate.isNumber, numberValue => __foldkitBrandViewResult((leafSpan('json-number', globalThis.String(numberValue))), "@foldkit/devtools/overlay.js#anonymous~51")), Match.when(Predicate.isBoolean, booleanValue => __foldkitBrandViewResult((leafSpan('json-boolean', globalThis.String(booleanValue))), "@foldkit/devtools/overlay.js#anonymous~52")), Match.orElse(unknownValue => __foldkitBrandViewResult((leafSpan('json-null', globalThis.String(unknownValue))), "@foldkit/devtools/overlay.js#anonymous~53")))), "@foldkit/devtools/overlay.js#leafValueView");
    const keyView = (key) => __foldkitBrandViewResult((h.span([h.Class('json-key')], [`${key}:\u00a0`])), "@foldkit/devtools/overlay.js#keyView");
    const CHEVRON_RIGHT = 'M8.25 4.5l7.5 7.5-7.5 7.5';
    const CHEVRON_DOWN = 'M19.5 8.25l-7.5 7.5-7.5-7.5';
    const COPY_ICON = 'M8 8h10a2 2 0 012 2v8a2 2 0 01-2 2h-8a2 2 0 01-2-2V8Zm8 0V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2';
    const COPY_SUCCESS_ICON = 'M4.5 12.75l6 6 9-13.5';
    const arrowView = (isExpanded) => __foldkitBrandViewResult((h.svg([
        h.AriaHidden(true),
        h.Class('json-arrow shrink-0'),
        h.Xmlns('http://www.w3.org/2000/svg'),
        h.Fill('none'),
        h.ViewBox('0 0 24 24'),
        h.StrokeWidth('2'),
        h.Stroke('currentColor'),
    ], [
        h.path([
            h.StrokeLinecap('round'),
            h.StrokeLinejoin('round'),
            h.D(isExpanded ? CHEVRON_DOWN : CHEVRON_RIGHT),
        ]),
    ])), "@foldkit/devtools/overlay.js#arrowView");
    const tagLabelView = (tag) => __foldkitBrandViewResult((h.span([h.Class('json-tag')], [tag])), "@foldkit/devtools/overlay.js#tagLabelView");
    const copyPayloadButtonView = (payload, targetId, copyStates, subject) => {
        const maybeCopyState = HashMap.get(copyStates, targetId);
        const isCopying = Option.exists(maybeCopyState, state => __foldkitBrandViewResult((state._tag === 'Copying'), "@foldkit/devtools/overlay.js#anonymous~54"));
        const isCopied = Option.exists(maybeCopyState, state => __foldkitBrandViewResult((state._tag === 'Copied'), "@foldkit/devtools/overlay.js#anonymous~55"));
        const ariaLabel = Option.match(maybeCopyState, {
            onNone: () => __foldkitBrandViewResult((`Copy ${subject} as JSON`), "@foldkit/devtools/overlay.js#onNone~3"),
            onSome: CopyState.match({
                Copying: () => __foldkitBrandViewResult((`Copying ${subject} as JSON`), "@foldkit/devtools/overlay.js#Copying"),
                Copied: () => __foldkitBrandViewResult((`Copied ${subject} as JSON`), "@foldkit/devtools/overlay.js#Copied"),
            }),
        });
        return __foldkitBrandViewResult((h.span([h.Class('dt-copy-control shrink-0')], [
            h.button([
                h.Class(clsx('dt-copy-button', isCopied && 'dt-copy-success')),
                h.Type('button'),
                h.AriaLabel(ariaLabel),
                h.AriaDisabled(isCopying || isCopied),
                h.Title(isCopied ? 'Copied' : 'Copy as JSON'),
                ...(Option.isNone(maybeCopyState)
                    ? [h.OnClick(Message.ClickedCopyPayload({ targetId, payload }))]
                    : []),
            ], [
                h.svg([
                    h.AriaHidden(true),
                    h.Class('dt-copy-icon'),
                    h.Xmlns('http://www.w3.org/2000/svg'),
                    h.Fill('none'),
                    h.ViewBox('0 0 24 24'),
                    h.StrokeWidth(isCopied ? '2' : '1.5'),
                    h.Stroke('currentColor'),
                ], [
                    h.path([
                        h.StrokeLinecap('round'),
                        h.StrokeLinejoin('round'),
                        h.D(isCopied ? COPY_SUCCESS_ICON : COPY_ICON),
                    ]),
                ]),
            ]),
            h.span([h.Role('status'), h.AriaLive('polite'), h.Class('sr-only')], [isCopied ? 'Copied to clipboard' : '']),
        ])), "@foldkit/devtools/overlay.js#copyPayloadButtonView");
    };
    const previewView = (preview) => __foldkitBrandViewResult((h.span([h.Class('json-preview')], [preview])), "@foldkit/devtools/overlay.js#previewView");
    const diffDotView = h.span([h.Class('diff-dot')]);
    const inlineDiffDotView = h.span([h.Class('diff-dot-inline')]);
    const RowSegment = defineTaggedUnion({
        ArrowSegment: { isExpanded: Schema.Boolean },
        DiffDotSegment: {},
        KeyLabelSegment: { key: Schema.String },
        TagLabelSegment: { tag: Schema.String },
        PreviewSegment: { preview: Schema.String },
        LeafValueSegment: { value: Schema.Unknown },
    });
    const rowSegmentView = RowSegment.match({
        ArrowSegment: ({ isExpanded }) => __foldkitBrandViewResult((arrowView(isExpanded)), "@foldkit/devtools/overlay.js#ArrowSegment"),
        DiffDotSegment: () => __foldkitBrandViewResult((diffDotView), "@foldkit/devtools/overlay.js#DiffDotSegment"),
        KeyLabelSegment: ({ key }) => __foldkitBrandViewResult((keyView(key)), "@foldkit/devtools/overlay.js#KeyLabelSegment"),
        TagLabelSegment: ({ tag }) => __foldkitBrandViewResult((tagLabelView(tag)), "@foldkit/devtools/overlay.js#TagLabelSegment"),
        PreviewSegment: ({ preview }) => __foldkitBrandViewResult((previewView(preview)), "@foldkit/devtools/overlay.js#PreviewSegment"),
        LeafValueSegment: ({ value }) => __foldkitBrandViewResult((leafValueView(value)), "@foldkit/devtools/overlay.js#LeafValueSegment"),
    });
    const flattenTree = ({ value, treePath, depth, key, ...shared }) => {
        const { rootPath, expandedPaths, changedPaths, affectedPaths, accumulator, indentRootChildren, } = shared;
        const isRoot = treePath === rootPath;
        const nodeIsExpandable = isExpandable(value);
        const isExpanded = nodeIsExpandable && (isRoot || HashSet.has(expandedPaths, treePath));
        const tag = isTagged(value) ? value._tag : '';
        accumulator.push({
            value,
            treePath,
            depth,
            key,
            isExpandable: nodeIsExpandable,
            isExpanded,
            isChanged: HashSet.has(changedPaths, treePath),
            isAffected: HashSet.has(affectedPaths, treePath),
            isRoot,
            tag,
        });
        if (!isExpanded) {
            return;
        }
        const childDepth = isRoot && !indentRootChildren ? depth : depth + 1;
        if (globalThis.Array.isArray(value)) {
            value.forEach((item, arrayIndex) => __foldkitBrandViewResult((flattenTree({
                ...shared,
                value: item,
                treePath: `${treePath}.${arrayIndex}`,
                depth: childDepth,
                key: globalThis.String(arrayIndex),
            })), "@foldkit/devtools/overlay.js#anonymous~56"));
        }
        else if (Predicate.isObject(value)) {
            pipe(value, Record.toEntries, Array.filter(([entryKey]) => __foldkitBrandViewResult((entryKey !== '_tag'), "@foldkit/devtools/overlay.js#anonymous~57")), Array.forEach(([entryKey, childValue]) => __foldkitBrandViewResult((flattenTree({
                ...shared,
                value: childValue,
                treePath: `${treePath}.${entryKey}`,
                depth: childDepth,
                key: entryKey,
            })), "@foldkit/devtools/overlay.js#anonymous~58")));
        }
    };
    const flatNodeView = (value, treePath, depth, key, nodeIsExpandable, isExpanded, isChanged, isAffected, isRoot, tag) => {
        const indent = h.Style({ paddingLeft: `${depth * TREE_INDENT_PX}px` });
        const hasDiffDot = isChanged || isAffected;
        if (!nodeIsExpandable) {
            const rowSegments = [
                ...(hasDiffDot ? [RowSegment.DiffDotSegment()] : []),
                ...(String.isNonEmpty(key)
                    ? [RowSegment.KeyLabelSegment({ key })]
                    : []),
                RowSegment.LeafValueSegment({ value }),
            ];
            return __foldkitBrandViewResult((h.ul([
                h.Key(treePath),
                h.Class(clsx('tree-row flex items-center gap-px font-mono text-2xs', {
                    'diff-changed': isChanged,
                })),
                indent,
            ], rowSegments.map(segment => __foldkitBrandViewResult((h.keyed('li')(segment._tag, [h.Class('contents')], [rowSegmentView(segment)])), "@foldkit/devtools/overlay.js#anonymous~59")))), "@foldkit/devtools/overlay.js#flatNodeView");
        }
        const preview = isExpanded
            ? globalThis.Array.isArray(value)
                ? `(${value.length})`
                : ''
            : collapsedPreview(value);
        const rowSegments = [
            ...(isRoot ? [] : [RowSegment.ArrowSegment({ isExpanded })]),
            ...(!isRoot && hasDiffDot ? [RowSegment.DiffDotSegment()] : []),
            ...(String.isNonEmpty(key) ? [RowSegment.KeyLabelSegment({ key })] : []),
            ...(String.isNonEmpty(tag) ? [RowSegment.TagLabelSegment({ tag })] : []),
            RowSegment.PreviewSegment({ preview }),
        ];
        return __foldkitBrandViewResult((h.ul([
            h.Key(treePath),
            h.Class(clsx('tree-row flex items-center gap-px font-mono text-2xs', {
                'tree-row-expandable cursor-pointer': !isRoot,
                'diff-changed': isChanged,
            })),
            indent,
            ...(isRoot
                ? []
                : [h.OnClick(Message.ToggledTreeNode({ path: treePath }))]),
        ], rowSegments.map(segment => __foldkitBrandViewResult((h.keyed('li')(segment._tag, [h.Class('contents')], [rowSegmentView(segment)])), "@foldkit/devtools/overlay.js#anonymous~60")))), "@foldkit/devtools/overlay.js#flatNodeView");
    };
    const renderFlatNode = (node) => __foldkitBrandViewResult((lazyTreeNode(node.treePath, flatNodeView, [
        node.value,
        node.treePath,
        node.depth,
        node.key,
        node.isExpandable,
        node.isExpanded,
        node.isChanged,
        node.isAffected,
        node.isRoot,
        node.tag,
    ])), "@foldkit/devtools/overlay.js#renderFlatNode");
    const treeView = (value, rootPath, expandedPaths, changedPaths, affectedPaths, maybeRootLabel, indentRootChildren) => {
        const nodes = [];
        flattenTree({
            value: toInspectableValue(value),
            treePath: rootPath,
            rootPath,
            expandedPaths,
            changedPaths,
            affectedPaths,
            depth: 0,
            key: Option.getOrElse(maybeRootLabel, () => __foldkitBrandViewResult((''), "@foldkit/devtools/overlay.js#anonymous~61")),
            accumulator: nodes,
            indentRootChildren,
        });
        return __foldkitBrandViewResult((h.div([
            h.Class('inspector-tree flex-1 overflow-auto min-h-0 min-w-0 overscroll-none'),
        ], nodes.map(renderFlatNode))), "@foldkit/devtools/overlay.js#treeView");
    };
    const inspectedTimestamp = (model) => {
        const selectedIndex = selectedHistoryIndex(model);
        if (selectedIndex === INIT_INDEX) {
            return __foldkitBrandViewResult(('0ms'), "@foldkit/devtools/overlay.js#inspectedTimestamp");
        }
        const baseTimestamp = pipe(model.entries, Array.head, Option.match({
            onNone: () => __foldkitBrandViewResult((0), "@foldkit/devtools/overlay.js#onNone~4"),
            onSome: ({ timestamp }) => __foldkitBrandViewResult((timestamp), "@foldkit/devtools/overlay.js#onSome~3"),
        }));
        return __foldkitBrandViewResult((pipe(Array.get(model.entries, selectedIndex - model.startIndex), Option.map(entry => {
            const delta = entry.timestamp - baseTimestamp;
            const seconds = Math.floor(delta / MILLIS_PER_SECOND);
            const remainingMs = delta % MILLIS_PER_SECOND;
            return __foldkitBrandViewResult((seconds > 0
                ? `+${seconds}s ${remainingMs.toFixed(1)}ms`
                : `+${remainingMs.toFixed(1)}ms`), "@foldkit/devtools/overlay.js#anonymous~62");
        }), Option.getOrElse(() => __foldkitBrandViewResult((''), "@foldkit/devtools/overlay.js#anonymous~63")))), "@foldkit/devtools/overlay.js#inspectedTimestamp");
    };
    const emptyInspectorView = h.div([
        h.Class('flex-1 flex items-center justify-center text-dt-muted text-2xs font-mono min-w-0'),
    ], ['Click a message to inspect']);
    const noMessageView = () => __foldkitBrandViewResult((h.div([
        h.Class('flex-1 flex items-center justify-center text-dt-muted text-2xs font-mono min-w-0'),
    ], ['init: no Message'])), "@foldkit/devtools/overlay.js#noMessageView");
    const payloadHeaderView = (label, payload, targetId, copyStates) => __foldkitBrandViewResult((h.div([
        h.Class('flex items-center justify-between px-2 py-1 border-b text-2xs text-dt-muted font-mono shrink-0'),
    ], [
        h.span([], [label]),
        copyPayloadButtonView(payload, targetId, copyStates, `${label} payload`),
    ])), "@foldkit/devtools/overlay.js#payloadHeaderView");
    const modelTabContent = (inspectedModel, expandedPaths, changedPaths, affectedPaths, selectedIndex, copyStates) => __foldkitBrandViewResult((h.div([h.Class('flex flex-col flex-1 min-h-0 min-w-0')], [
        payloadHeaderView('Model', inspectedModel, `Model:${selectedIndex}`, copyStates),
        treeView(inspectedModel, 'root', expandedPaths, changedPaths, affectedPaths, Option.none(), true),
    ])), "@foldkit/devtools/overlay.js#modelTabContent");
    const unwrapToLeaf = (message) => {
        if (isTagged(message) &&
            GOT_MESSAGE_PATTERN.test(message._tag) &&
            Predicate.hasProperty(message, 'message') &&
            Predicate.isNotUndefined(message.message)) {
            return __foldkitBrandViewResult((unwrapToLeaf(message.message)), "@foldkit/devtools/overlay.js#unwrapToLeaf");
        }
        else {
            return __foldkitBrandViewResult((message), "@foldkit/devtools/overlay.js#unwrapToLeaf");
        }
    };
    const unwrapIfFiltered = (message, maybeSubmodelFilter) => {
        if (Option.isNone(maybeSubmodelFilter)) {
            return __foldkitBrandViewResult((message), "@foldkit/devtools/overlay.js#unwrapIfFiltered");
        }
        const { value: filterTag } = maybeSubmodelFilter;
        let current = message;
        let matched = false;
        while (isTagged(current) && GOT_MESSAGE_PATTERN.test(current._tag)) {
            if (current._tag === filterTag) {
                matched = true;
            }
            // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
            const inner = current?.['message'];
            if (inner === undefined) {
                break;
            }
            current = inner;
            if (matched) {
                break;
            }
        }
        return __foldkitBrandViewResult((current), "@foldkit/devtools/overlay.js#unwrapIfFiltered");
    };
    const messageTabContent = (maybeInspectedMessage, maybeSubmodelFilter, isFlattened, expandedPaths, timestamp, selectedIndex, copyStates) => __foldkitBrandViewResult((Option.match(maybeInspectedMessage, {
        onNone: noMessageView,
        onSome: rawMessage => {
            const message = isFlattened
                ? unwrapToLeaf(rawMessage)
                : unwrapIfFiltered(rawMessage, maybeSubmodelFilter);
            return __foldkitBrandViewResult((h.div([h.Class('flex flex-col flex-1 min-h-0 min-w-0')], [
                h.div([
                    h.Class('flex items-center justify-between px-2 py-1 border-b text-2xs text-dt-muted font-mono shrink-0'),
                ], [
                    h.span([], [timestamp]),
                    copyPayloadButtonView(message, `Message:${selectedIndex}:${isFlattened}:${Option.getOrElse(maybeSubmodelFilter, () => __foldkitBrandViewResult(('All'), "@foldkit/devtools/overlay.js#anonymous~64"))}`, copyStates, 'Message payload'),
                ]),
                h.div([h.Class('flex flex-col flex-1 min-h-0 min-w-0 pt-1 pl-1')], [
                    treeView(message, 'root', expandedPaths, HashSet.empty(), HashSet.empty(), Option.none(), false),
                ]),
            ])), "@foldkit/devtools/overlay.js#onSome~4");
        },
    })), "@foldkit/devtools/overlay.js#messageTabContent");
    const selectedHistoryIndex = (model) => {
        const lastIndex = Array.match(model.entries, {
            onEmpty: () => __foldkitBrandViewResult((INIT_INDEX), "@foldkit/devtools/overlay.js#onEmpty~4"),
            onNonEmpty: () => __foldkitBrandViewResult((model.startIndex + model.entries.length - 1), "@foldkit/devtools/overlay.js#onNonEmpty~4"),
        });
        return __foldkitBrandViewResult((Match.value(mode).pipe(Match.when('TimeTravel', () => __foldkitBrandViewResult((model.isPaused ? model.pausedAtIndex : lastIndex), "@foldkit/devtools/overlay.js#anonymous~65")), Match.when('Inspect', () => __foldkitBrandViewResult((model.selectedIndex), "@foldkit/devtools/overlay.js#anonymous~66")), Match.exhaustive)), "@foldkit/devtools/overlay.js#selectedHistoryIndex");
    };
    const selectedCommands = (model) => {
        const selectedIndex = selectedHistoryIndex(model);
        if (selectedIndex === INIT_INDEX) {
            return __foldkitBrandViewResult((model.initCommands), "@foldkit/devtools/overlay.js#selectedCommands");
        }
        else {
            return __foldkitBrandViewResult((pipe(model.entries, Array.get(selectedIndex - model.startIndex), Option.map(entry => __foldkitBrandViewResult((entry.commands), "@foldkit/devtools/overlay.js#anonymous~67")), Option.getOrElse(() => __foldkitBrandViewResult((NO_COMMANDS), "@foldkit/devtools/overlay.js#anonymous~68")))), "@foldkit/devtools/overlay.js#selectedCommands");
        }
    };
    const flattenCommand = (command, index, expandedPaths) => {
        const taggedValue = taggedPayload(command.name, command.args);
        const rootPath = `command-${index}`;
        const nodes = [];
        flattenTree({
            value: toInspectableValue(taggedValue),
            treePath: rootPath,
            rootPath,
            expandedPaths,
            changedPaths: HashSet.empty(),
            affectedPaths: HashSet.empty(),
            depth: 0,
            key: '',
            accumulator: nodes,
            indentRootChildren: false,
        });
        return __foldkitBrandViewResult((nodes), "@foldkit/devtools/overlay.js#flattenCommand");
    };
    const commandsTabContent = (commands, expandedPaths, selectedIndex, copyStates) => __foldkitBrandViewResult((Array.match(commands, {
        onEmpty: () => __foldkitBrandViewResult((h.div([
            h.Class('flex-1 flex items-center justify-center text-dt-muted text-2xs font-mono min-w-0'),
        ], ['No Commands returned'])), "@foldkit/devtools/overlay.js#onEmpty~5"),
        onNonEmpty: commandList => __foldkitBrandViewResult((h.div([
            h.Class('dt-payload-list flex flex-col flex-1 min-h-0 min-w-0 overflow-auto overscroll-none'),
        ], Array.map(commandList, (command, index) => __foldkitBrandViewResult((h.div([h.Class('flex items-start px-2 py-1 border-b gap-1.5')], [
            h.span([h.Class(indexClass)], [globalThis.String(index + 1)]),
            h.div([h.Class('flex flex-col flex-1 min-w-0')], [
                ...Option.match(command.maybeSubmodelPath, {
                    onNone: () => __foldkitBrandViewResult(([
                        h.div([h.Class('text-2xs text-dt-muted font-mono')], [
                            h.span([h.AriaHidden(true)], ['…']),
                            h.span([h.Class('sr-only')], ['Destination pending']),
                        ]),
                    ]), "@foldkit/devtools/overlay.js#onNone~5"),
                    onSome: submodelPath => __foldkitBrandViewResult((Array.match(submodelPath, {
                        onEmpty: () => __foldkitBrandViewResult(([]), "@foldkit/devtools/overlay.js#onEmpty~6"),
                        onNonEmpty: submodelPath => __foldkitBrandViewResult(([
                            h.div([
                                h.Class('text-2xs text-dt-muted font-mono truncate'),
                            ], [formatSubmodelPath(submodelPath)]),
                        ]), "@foldkit/devtools/overlay.js#onNonEmpty~6"),
                    })), "@foldkit/devtools/overlay.js#onSome~5"),
                }),
                ...Array.map(flattenCommand(command, index, expandedPaths), renderFlatNode),
            ]),
            copyPayloadButtonView(taggedPayload(command.name, command.args), `Command:${selectedIndex}:${index}`, copyStates, `Command ${index + 1} (${command.name}) payload`),
        ])), "@foldkit/devtools/overlay.js#anonymous~69")))), "@foldkit/devtools/overlay.js#onNonEmpty~5"),
    })), "@foldkit/devtools/overlay.js#commandsTabContent");
    const selectedMountActivity = (model) => {
        const selectedIndex = selectedHistoryIndex(model);
        if (selectedIndex === INIT_INDEX) {
            return __foldkitBrandViewResult(({ starts: model.initMountStarts, ends: NO_MOUNTS }), "@foldkit/devtools/overlay.js#selectedMountActivity");
        }
        else {
            return __foldkitBrandViewResult((pipe(model.entries, Array.get(selectedIndex - model.startIndex), Option.match({
                onNone: () => (__foldkitBrandViewResult(({ starts: NO_MOUNTS, ends: NO_MOUNTS }), "@foldkit/devtools/overlay.js#onNone~6")),
                onSome: entry => (__foldkitBrandViewResult(({
                    starts: entry.mountStarts,
                    ends: entry.mountEnds,
                }), "@foldkit/devtools/overlay.js#onSome~6")),
            }))), "@foldkit/devtools/overlay.js#selectedMountActivity");
        }
    };
    const flattenMount = (mount, sectionLabel, index, expandedPaths) => {
        const taggedValue = taggedPayload(mount.name, mount.args);
        const rootPath = `mount-${sectionLabel}-${index}`;
        const nodes = [];
        flattenTree({
            value: toInspectableValue(taggedValue),
            treePath: rootPath,
            rootPath,
            expandedPaths,
            changedPaths: HashSet.empty(),
            affectedPaths: HashSet.empty(),
            depth: 0,
            key: '',
            accumulator: nodes,
            indentRootChildren: false,
        });
        return __foldkitBrandViewResult((nodes), "@foldkit/devtools/overlay.js#flattenMount");
    };
    const mountListSection = (label, mounts, expandedPaths, selectedIndex, copyStates) => __foldkitBrandViewResult((h.div([h.Class('flex flex-col shrink-0')], [
        h.div([
            h.Class('px-2 py-1 border-b text-2xs text-dt-muted font-mono shrink-0'),
        ], [label]),
        ...Array.map(mounts, (mount, index) => __foldkitBrandViewResult((h.div([h.Class('flex items-start px-2 py-1 border-b gap-1.5')], [
            h.span([h.Class(indexClass)], [globalThis.String(index + 1)]),
            h.div([h.Class('flex flex-col flex-1 min-w-0')], Array.map(flattenMount(mount, label, index, expandedPaths), renderFlatNode)),
            copyPayloadButtonView(taggedPayload(mount.name, mount.args), `Mount:${selectedIndex}:${label}:${index}`, copyStates, `${label} Mount ${index + 1} (${mount.name}) payload`),
        ])), "@foldkit/devtools/overlay.js#anonymous~70")),
    ])), "@foldkit/devtools/overlay.js#mountListSection");
    const mountsTabContent = (starts, ends, expandedPaths, selectedIndex, copyStates) => {
        const hasAny = Array.isReadonlyArrayNonEmpty(starts) ||
            Array.isReadonlyArrayNonEmpty(ends);
        if (!hasAny) {
            return __foldkitBrandViewResult((h.div([
                h.Class('flex-1 flex items-center justify-center text-dt-muted text-2xs font-mono min-w-0'),
            ], ['No Mounts during this render'])), "@foldkit/devtools/overlay.js#mountsTabContent");
        }
        return __foldkitBrandViewResult((h.div([
            h.Class('dt-payload-list flex flex-col flex-1 min-h-0 min-w-0 overflow-auto overscroll-none'),
        ], [
            ...(Array.isReadonlyArrayNonEmpty(starts)
                ? [
                    mountListSection('Started', starts, expandedPaths, selectedIndex, copyStates),
                ]
                : []),
            ...(Array.isReadonlyArrayNonEmpty(ends)
                ? [
                    mountListSection('Ended', ends, expandedPaths, selectedIndex, copyStates),
                ]
                : []),
        ])), "@foldkit/devtools/overlay.js#mountsTabContent");
    };
    const inspectorTabContent = (model, tab, inspectedModel) => {
        const selectedIndex = selectedHistoryIndex(model);
        return __foldkitBrandViewResult((Match.value(tab).pipe(Match.when('Model', () => __foldkitBrandViewResult((lazyTabContent('Model', modelTabContent, [
            inspectedModel,
            model.expandedPaths,
            model.changedPaths,
            model.affectedPaths,
            selectedIndex,
            model.copyStates,
        ])), "@foldkit/devtools/overlay.js#anonymous~71")), Match.when('Message', () => __foldkitBrandViewResult((lazyTabContent('Message', messageTabContent, [
            model.maybeInspectedMessage,
            model.maybeSubmodelFilter,
            model.isFlattened,
            model.expandedPaths,
            inspectedTimestamp(model),
            selectedIndex,
            model.copyStates,
        ])), "@foldkit/devtools/overlay.js#anonymous~72")), Match.when('Commands', () => __foldkitBrandViewResult((lazyTabContent('Commands', commandsTabContent, [
            selectedCommands(model),
            model.expandedPaths,
            selectedIndex,
            model.copyStates,
        ])), "@foldkit/devtools/overlay.js#anonymous~73")), Match.when('Mounts', () => {
            const { starts, ends } = selectedMountActivity(model);
            return __foldkitBrandViewResult((lazyTabContent('Mounts', mountsTabContent, [
                starts,
                ends,
                model.expandedPaths,
                selectedIndex,
                model.copyStates,
            ])), "@foldkit/devtools/overlay.js#anonymous~74");
        }), Match.exhaustive)), "@foldkit/devtools/overlay.js#inspectorTabContent");
    };
    const inspectorPaneView = (model) => __foldkitBrandViewResult((h.div([
        h.Class('flex flex-col border-l min-w-0 min-h-0 flex-1 dt-inspector-pane'),
    ], [
        h.submodel({
            slotId: model.inspectorTabs.id,
            model: model.inspectorTabs,
            view: InspectorTabs.view,
            viewInputs: {
                tabs: INSPECTOR_TABS,
                selectedValue: model.activeInspectorTab,
                ariaLabel: 'Inspector tabs',
                panelMount: 'All',
                toView: ({ tablist, tabs, activeIndex }) => __foldkitBrandViewResult((h.div([h.Class('flex flex-col flex-1 min-h-0')], [
                    h.div([...tablist, h.Class('flex border-b shrink-0')], tabs.map(tab => __foldkitBrandViewResult((h.button([
                        ...tab.tab,
                        h.Class(clsx('dt-tab-button cursor-pointer text-base font-mono px-3 py-1', tab.isActive
                            ? 'text-dt dt-tab-active'
                            : 'text-dt-muted')),
                    ], [h.span([], [tab.value])])), "@foldkit/devtools/overlay.js#anonymous~75"))),
                    ...tabs.map(tab => __foldkitBrandViewResult((h.div([
                        ...tab.panel,
                        h.Class('flex flex-col flex-1 min-h-0 min-w-0'),
                        h.Hidden(tab.index !== activeIndex),
                        ...(tab.index === activeIndex
                            ? []
                            : [h.Style({ display: 'none' })]),
                    ], [
                        Option.match(model.maybeInspectedModel, {
                            onNone: () => __foldkitBrandViewResult((emptyInspectorView), "@foldkit/devtools/overlay.js#onNone~7"),
                            onSome: inspectedModel => __foldkitBrandViewResult((inspectorTabContent(model, tab.value, inspectedModel)), "@foldkit/devtools/overlay.js#onSome~7"),
                        }),
                    ])), "@foldkit/devtools/overlay.js#anonymous~76")),
                ])), "@foldkit/devtools/overlay.js#toView"),
            },
            toParentMessage: message => __foldkitBrandViewResult((Message.GotInspectorTabsMessage({ message })), "@foldkit/devtools/overlay.js#toParentMessage~5"),
        }),
    ])), "@foldkit/devtools/overlay.js#inspectorPaneView");
    // MESSAGE LIST
    const badgeView = (model) => __foldkitBrandViewResult((h.button([
        h.Class(clsx('fixed bg-dt-bg text-dt cursor-pointer flex flex-col items-center justify-center font-mono outline-none dt-badge', BADGE_POSITION_CLASS[position], model.isPaused ? 'dt-badge-paused' : 'dt-badge-accent')),
        h.Style({ width: '22px', height: '56px', fontSize: '10px' }),
        h.OnClick(Message.ClickedToggle()),
    ], [
        model.isOpen
            ? h.svg([
                h.AriaHidden(true),
                h.Xmlns('http://www.w3.org/2000/svg'),
                h.Fill('none'),
                h.ViewBox('0 0 24 24'),
                h.StrokeWidth('1.5'),
                h.Stroke('currentColor'),
                h.Style({ width: '12px', height: '12px' }),
            ], [
                h.path([
                    h.StrokeLinecap('round'),
                    h.StrokeLinejoin('round'),
                    h.D('M6 18L18 6M6 6l12 12'),
                ]),
            ])
            : h.div([
                h.Class(clsx('flex flex-col items-center gap-0.5 font-semibold tracking-wider leading-none', model.isPaused ? 'text-dt-bg' : 'text-dt-muted')),
            ], [h.span([], ['D']), h.span([], ['E']), h.span([], ['V'])]),
    ])), "@foldkit/devtools/overlay.js#badgeView");
    const headerClass = 'flex items-center justify-between px-3 py-1.5 border-b shrink-0';
    const actionButtonClass = 'dt-resume-button bg-transparent border-none text-dt-live cursor-pointer text-base font-mono font-medium';
    const statusClass = 'text-base font-mono';
    const clearHistoryButton = () => __foldkitBrandViewResult((h.button([h.Class(headerButtonClass), h.OnClick(Message.ClickedClear())], ['Clear history'])), "@foldkit/devtools/overlay.js#clearHistoryButton");
    const CHECK_ICON = 'M4.5 12.75l6 6 9-13.5';
    const checkIconView = h.svg([
        h.AriaHidden(true),
        h.Class('dt-filter-check shrink-0'),
        h.Xmlns('http://www.w3.org/2000/svg'),
        h.Fill('none'),
        h.ViewBox('0 0 24 24'),
        h.StrokeWidth('2'),
        h.Stroke('currentColor'),
    ], [
        h.path([
            h.D(CHECK_ICON),
            h.StrokeLinecap('round'),
            h.StrokeLinejoin('round'),
        ]),
    ]);
    const filterItemLabel = (item) => __foldkitBrandViewResult((String.isNonEmpty(item) ? submodelSegmentLabel(item) : 'All Messages'), "@foldkit/devtools/overlay.js#filterItemLabel");
    const ARROW_UP = 'M4.5 10.5L12 3m0 0l7.5 7.5M12 3v18';
    const arrowUpIconView = h.svg([
        h.AriaHidden(true),
        h.Class('dt-scroll-pill-icon shrink-0'),
        h.Xmlns('http://www.w3.org/2000/svg'),
        h.Fill('none'),
        h.ViewBox('0 0 24 24'),
        h.StrokeWidth('2'),
        h.Stroke('currentColor'),
    ], [
        h.path([
            h.D(ARROW_UP),
            h.StrokeLinecap('round'),
            h.StrokeLinejoin('round'),
        ]),
    ]);
    const scrollToTopPillView = () => __foldkitBrandViewResult((h.button([h.Class('dt-scroll-pill'), h.OnClick(Message.ClickedScrollToTopPill())], [
        arrowUpIconView,
        h.span([h.Class('dt-scroll-pill-text')], ['Jump to top']),
    ])), "@foldkit/devtools/overlay.js#scrollToTopPillView");
    const submodelFilterView = (model) => {
        const buttonLabel = Option.match(model.maybeSubmodelFilter, {
            onNone: () => __foldkitBrandViewResult(('All Messages'), "@foldkit/devtools/overlay.js#onNone~8"),
            onSome: submodelSegmentLabel,
        });
        return __foldkitBrandViewResult((h.submodel({
            slotId: 'submodel-filter',
            model: model.submodelFilterListbox,
            view: SubmodelFilterListbox.view,
            viewInputs: {
                items: [ALL_MESSAGES_VALUE, ...model.submodelTags],
                maybeSelectedValue: Option.orElseSome(model.maybeSubmodelFilter, () => __foldkitBrandViewResult((ALL_MESSAGES_VALUE), "@foldkit/devtools/overlay.js#anonymous~77")),
                itemToConfig: item => (__foldkitBrandViewResult(({
                    className: 'dt-filter-item',
                    content: h.div([h.Class('flex items-center gap-2')], [checkIconView, h.span([], [filterItemLabel(item)])]),
                }), "@foldkit/devtools/overlay.js#itemToConfig")),
                buttonContent: h.span([h.Class('flex flex-1 items-center justify-between')], [
                    h.span([], [buttonLabel]),
                    h.svg([
                        h.AriaHidden(true),
                        h.Class('json-arrow shrink-0'),
                        h.Xmlns('http://www.w3.org/2000/svg'),
                        h.Fill('none'),
                        h.ViewBox('0 0 24 24'),
                        h.StrokeWidth('2'),
                        h.Stroke('currentColor'),
                    ], [
                        h.path([
                            h.D(CHEVRON_DOWN),
                            h.StrokeLinecap('round'),
                            h.StrokeLinejoin('round'),
                        ]),
                    ]),
                ]),
                buttonClassName: 'dt-filter-button',
                itemsClassName: 'dt-filter-items',
                className: 'dt-filter-wrapper',
                backdropClassName: 'dt-filter-backdrop',
            },
            toParentMessage: message => __foldkitBrandViewResult((Message.GotSubmodelFilterMessage({ message })), "@foldkit/devtools/overlay.js#toParentMessage~6"),
        })), "@foldkit/devtools/overlay.js#submodelFilterView");
    };
    // SETTINGS
    const flattenSwitchView = (model) => __foldkitBrandViewResult((Switch.view({
        id: FLATTEN_SWITCH_ID,
        isChecked: model.isFlattened,
        hasDescription: true,
        onToggle: isFlattened => __foldkitBrandViewResult((Message.ToggledFlatten({ isFlattened })), "@foldkit/devtools/overlay.js#onToggle"),
        toView: attributes => __foldkitBrandViewResult((h.div([h.Class('dt-settings-row')], [
            h.div([...attributes.button, h.Class('dt-switch')], [h.span([h.Class('dt-switch-thumb')])]),
            h.div([h.Class('dt-settings-row-text')], [
                h.label([...attributes.label, h.Class('dt-settings-row-label')], ['Flatten to leaf Message']),
                h.span([
                    ...attributes.description,
                    h.Class('dt-settings-row-description'),
                ], ['Label each row with its innermost Message']),
            ]),
        ])), "@foldkit/devtools/overlay.js#toView~2"),
    }, h)), "@foldkit/devtools/overlay.js#flattenSwitchView");
    const settingsScreenView = (model) => __foldkitBrandViewResult((h.div([h.Class('flex flex-col flex-1 min-h-0 overflow-y-auto overscroll-none')], [
        h.div([h.Class('flex flex-col')], [
            h.span([h.Class('dt-settings-section-title')], ['Message List']),
            flattenSwitchView(model),
        ]),
    ])), "@foldkit/devtools/overlay.js#settingsScreenView");
    const headerView = (model) => {
        const { status, maybeAction } = Match.value(mode).pipe(Match.withReturnType(), Match.when('TimeTravel', () => __foldkitBrandViewResult((model.isPaused
            ? {
                status: h.span([h.Class(`${statusClass} text-dt-paused`)], [
                    model.pausedAtIndex === INIT_INDEX
                        ? 'Paused (init)'
                        : `Paused (${model.pausedAtIndex + 1})`,
                ]),
                maybeAction: Option.some(h.button([
                    h.Class(actionButtonClass),
                    h.OnClick(Message.ClickedResume()),
                ], ['Resume →'])),
            }
            : {
                status: h.span([h.Class(`${statusClass} text-dt-live font-medium`)], ['Live']),
                maybeAction: Option.none(),
            }), "@foldkit/devtools/overlay.js#anonymous~78")), Match.when('Inspect', () => (__foldkitBrandViewResult(({
            status: h.span([h.Class(`${statusClass} text-dt-accent`)], [
                model.selectedIndex === INIT_INDEX
                    ? 'Inspecting (init)'
                    : `Inspecting (${model.selectedIndex + 1})`,
            ]),
            maybeAction: OptionExt.when(!model.isFollowingLatest, h.button([
                h.Class(actionButtonClass),
                h.OnClick(Message.ClickedFollowLatest()),
            ], ['Follow Latest →'])),
        }), "@foldkit/devtools/overlay.js#anonymous~79"))), Match.exhaustive);
        const maybeClearHistoryButton = OptionExt.when(!model.isPaused, clearHistoryButton());
        return __foldkitBrandViewResult((h.header([h.Class(headerClass)], [
            status,
            ...Option.toArray(maybeAction),
            ...Option.toArray(maybeClearHistoryButton),
        ])), "@foldkit/devtools/overlay.js#headerView");
    };
    const initRowView = (isSelected, isPausedHere) => __foldkitBrandViewResult((h.keyed('li')('init', [
        h.Class(clsx(ROW_BASE, { selected: isSelected })),
        h.OnClick(Message.ClickedRow({ index: INIT_INDEX })),
    ], [
        ...OptionExt.when(mode === 'TimeTravel', h.span([h.Class('pause-column')], isPausedHere ? [pauseIconView] : [])).pipe(Option.toArray),
        h.span([h.Class('dot-column')]),
        h.span([h.Class(indexClass)]),
        h.span([h.Class('text-base text-dt-muted font-mono')], ['init']),
    ])), "@foldkit/devtools/overlay.js#initRowView");
    const pauseIconView = h.svg([
        h.AriaHidden(true),
        h.Class('dt-pause-icon'),
        h.Xmlns('http://www.w3.org/2000/svg'),
        h.Fill('none'),
        h.ViewBox('0 0 24 24'),
        h.StrokeWidth('2.5'),
        h.Stroke('currentColor'),
    ], [
        h.path([
            h.StrokeLinecap('round'),
            h.StrokeLinejoin('round'),
            h.D('M5.75 3v18M18.25 3v18'),
        ]),
    ]);
    const messageRowView = (tag, absoluteIndex, isSelected, isPausedHere, timeDelta, isModelChanged) => __foldkitBrandViewResult((h.keyed('li')(globalThis.String(absoluteIndex), [
        h.Class(clsx(ROW_BASE, { selected: isSelected })),
        h.OnClick(Message.ClickedRow({ index: absoluteIndex })),
    ], [
        ...OptionExt.when(mode === 'TimeTravel', h.span([h.Class('pause-column')], isPausedHere ? [pauseIconView] : [])).pipe(Option.toArray),
        h.span([h.Class('dot-column')], isModelChanged ? [inlineDiffDotView] : []),
        h.span([h.Class(indexClass)], [globalThis.String(absoluteIndex + 1)]),
        h.span([h.Class('text-base text-dt font-mono flex-1 truncate')], [tag]),
        h.span([
            h.Class('text-2xs text-dt-muted font-mono shrink-0 text-right min-w-5'),
        ], [formatTimeDelta(timeDelta)]),
    ])), "@foldkit/devtools/overlay.js#messageRowView");
    const messageListBody = (entries, startIndex, selectedIndex, isPaused, pausedAtIndex, maybeFilterTag, isFlattened) => {
        const baseTimestamp = pipe(entries, Array.head, Option.match({
            onNone: () => __foldkitBrandViewResult((0), "@foldkit/devtools/overlay.js#onNone~9"),
            onSome: ({ timestamp }) => __foldkitBrandViewResult((timestamp), "@foldkit/devtools/overlay.js#onSome~8"),
        }));
        const isInitSelected = selectedIndex === INIT_INDEX;
        const isFiltered = Option.isSome(maybeFilterTag);
        const leafOrTag = (entry) => __foldkitBrandViewResult((Option.getOrElse(entry.maybeLeafTag, () => __foldkitBrandViewResult((entry.tag), "@foldkit/devtools/overlay.js#anonymous~80"))), "@foldkit/devtools/overlay.js#leafOrTag");
        const displayTagFor = (entry) => {
            if (isFlattened) {
                return __foldkitBrandViewResult((leafOrTag(entry)), "@foldkit/devtools/overlay.js#displayTagFor");
            }
            else {
                return __foldkitBrandViewResult((Option.match(maybeFilterTag, {
                    onNone: () => __foldkitBrandViewResult((entry.tag), "@foldkit/devtools/overlay.js#onNone~10"),
                    onSome: filterTag => __foldkitBrandViewResult((pipe(entry.submodelPath, Array.findFirstIndex(pathTag => __foldkitBrandViewResult((pathTag === filterTag), "@foldkit/devtools/overlay.js#anonymous~81")), Option.flatMap(filterIndex => __foldkitBrandViewResult((Array.get(entry.submodelPath, Number.increment(filterIndex))), "@foldkit/devtools/overlay.js#anonymous~82")), Option.orElse(() => __foldkitBrandViewResult((entry.maybeLeafTag), "@foldkit/devtools/overlay.js#anonymous~83")), Option.getOrElse(() => __foldkitBrandViewResult((entry.tag), "@foldkit/devtools/overlay.js#anonymous~84")))), "@foldkit/devtools/overlay.js#onSome~9"),
                })), "@foldkit/devtools/overlay.js#displayTagFor");
            }
        };
        const indexedEntries = pipe(entries, Array.map((entry, arrayIndex) => (__foldkitBrandViewResult(({
            entry,
            absoluteIndex: startIndex + arrayIndex,
        }), "@foldkit/devtools/overlay.js#anonymous~85"))), isFiltered
            ? Array.filter(({ entry }) => __foldkitBrandViewResult((Array.contains(entry.submodelPath, maybeFilterTag.value)), "@foldkit/devtools/overlay.js#anonymous~86"))
            : Function.identity);
        const messageRows = pipe(indexedEntries, Array.map(({ entry, absoluteIndex }) => {
            const isSelected = selectedIndex === absoluteIndex;
            const isPausedHere = isPaused && pausedAtIndex === absoluteIndex;
            const displayTag = displayTagFor(entry);
            return __foldkitBrandViewResult((lazyMessageRow(globalThis.String(absoluteIndex), messageRowView, [
                displayTag,
                absoluteIndex,
                isSelected,
                isPausedHere,
                entry.timestamp - baseTimestamp,
                entry.isModelChanged,
            ])), "@foldkit/devtools/overlay.js#anonymous~87");
        }), Array.reverse);
        return __foldkitBrandViewResult((h.ul([
            h.Class('message-list flex-1 overflow-y-auto min-h-0 overscroll-none'),
            h.OnScroll(scrollTop => __foldkitBrandViewResult((Message.ScrolledMessageList({ scrollTop })), "@foldkit/devtools/overlay.js#anonymous~88")),
        ], isFiltered
            ? messageRows
            : [
                ...messageRows,
                initRowView(isInitSelected, isPaused && pausedAtIndex === INIT_INDEX),
            ])), "@foldkit/devtools/overlay.js#messageListBody");
    };
    const messageListView = (model) => {
        const selectedIndex = selectedHistoryIndex(model);
        return __foldkitBrandViewResult((lazyMessageList(messageListBody, [
            model.entries,
            model.startIndex,
            selectedIndex,
            model.isPaused,
            model.pausedAtIndex,
            model.maybeSubmodelFilter,
            model.isFlattened,
        ])), "@foldkit/devtools/overlay.js#messageListView");
    };
    // SCRUBBER
    const scrubberPositionLabel = (model) => {
        const total = globalThis.String(model.entries.length).padStart(3, '0');
        const current = globalThis.String(model.scrubberValue).padStart(3, '0');
        return __foldkitBrandViewResult((`${current} / ${total}`), "@foldkit/devtools/overlay.js#scrubberPositionLabel");
    };
    const scrubberView = (model) => __foldkitBrandViewResult((h.submodel({
        slotId: model.scrubberSlider.id,
        model: model.scrubberSlider,
        view: Slider.view,
        viewInputs: {
            value: model.scrubberValue,
            ariaLabel: 'Session scrubber',
            getTrackRoot: () => __foldkitBrandViewResult((shadow), "@foldkit/devtools/overlay.js#getTrackRoot"),
            formatValue: value => __foldkitBrandViewResult((value === 0 ? 'init' : `Message ${globalThis.String(value)}`), "@foldkit/devtools/overlay.js#formatValue"),
            toView: attributes => __foldkitBrandViewResult((h.div([h.Class('flex items-center gap-3 flex-1 min-w-0')], [
                h.div([
                    ...attributes.root,
                    h.Class('dt-scrubber-control flex-1 flex items-center'),
                ], [
                    h.div([...attributes.track, h.Class('dt-scrubber-track')], [
                        h.div([
                            ...attributes.filledTrack,
                            h.Class('dt-scrubber-fill'),
                        ]),
                        h.div([
                            ...attributes.thumb,
                            h.Class('dt-scrubber-thumb'),
                        ]),
                    ]),
                ]),
                h.span([
                    h.Class('dt-scrubber-position text-2xs text-dt-muted font-mono shrink-0 tabular-nums'),
                ], [scrubberPositionLabel(model)]),
            ])), "@foldkit/devtools/overlay.js#toView~3"),
        },
        toParentMessage: message => __foldkitBrandViewResult((Message.GotScrubberSliderMessage({ message })), "@foldkit/devtools/overlay.js#toParentMessage~7"),
    })), "@foldkit/devtools/overlay.js#scrubberView");
    // FOOTER
    const isScrubberVisible = mode === 'TimeTravel';
    const GEAR_OUTER = 'M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z';
    const GEAR_INNER = 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z';
    const X_MARK = 'M6 18L18 6M6 6l12 12';
    const gearIconView = h.svg([
        h.AriaHidden(true),
        h.Class('dt-settings-icon shrink-0'),
        h.Xmlns('http://www.w3.org/2000/svg'),
        h.Fill('none'),
        h.ViewBox('0 0 24 24'),
        h.StrokeWidth('1.5'),
        h.Stroke('currentColor'),
    ], [
        h.path([
            h.D(GEAR_OUTER),
            h.StrokeLinecap('round'),
            h.StrokeLinejoin('round'),
        ]),
        h.path([
            h.D(GEAR_INNER),
            h.StrokeLinecap('round'),
            h.StrokeLinejoin('round'),
        ]),
    ]);
    const closeSettingsIconView = h.svg([
        h.AriaHidden(true),
        h.Class('dt-settings-icon shrink-0'),
        h.Xmlns('http://www.w3.org/2000/svg'),
        h.Fill('none'),
        h.ViewBox('0 0 24 24'),
        h.StrokeWidth('2'),
        h.Stroke('currentColor'),
    ], [
        h.path([
            h.D(X_MARK),
            h.StrokeLinecap('round'),
            h.StrokeLinejoin('round'),
        ]),
    ]);
    const settingsToggleView = (screen) => {
        const isSettingsOpen = screen === 'Settings';
        return __foldkitBrandViewResult((h.button([
            h.Class(clsx('dt-settings-button', {
                'dt-settings-button-active': isSettingsOpen,
            })),
            h.AriaLabel(isSettingsOpen ? 'Close settings' : 'Settings'),
            h.AriaPressed(globalThis.String(isSettingsOpen)),
            h.OnClick(Message.ClickedSettingsToggle()),
        ], [isSettingsOpen ? closeSettingsIconView : gearIconView])), "@foldkit/devtools/overlay.js#settingsToggleView");
    };
    const footerView = (model) => __foldkitBrandViewResult((h.div([
        h.Class('dt-footer flex items-center gap-3 px-3 py-2 border-t shrink-0'),
    ], [
        settingsToggleView(model.screen),
        ...OptionExt.when(isScrubberVisible, scrubberView(model)).pipe(Option.toArray),
    ])), "@foldkit/devtools/overlay.js#footerView");
    // PANEL
    const messagesScreenView = (model) => {
        const maybeSubmodelFilterView = OptionExt.when(Array.isReadonlyArrayNonEmpty(model.submodelTags), submodelFilterView(model));
        const maybeScrollToTopPillView = OptionExt.when(!model.isFollowingTop, scrollToTopPillView());
        return __foldkitBrandViewResult((h.div([h.Class('flex flex-1 min-h-0 dt-content')], [
            h.div([h.Class('flex flex-col min-h-0 dt-message-pane')], [
                ...Option.toArray(maybeSubmodelFilterView),
                ...Option.toArray(maybeScrollToTopPillView),
                messageListView(model),
            ]),
            inspectorPaneView(model),
        ])), "@foldkit/devtools/overlay.js#messagesScreenView");
    };
    const contentView = (model) => __foldkitBrandViewResult((Match.value(model.screen).pipe(Match.withReturnType(), Match.when('Messages', () => __foldkitBrandViewResult((messagesScreenView(model)), "@foldkit/devtools/overlay.js#anonymous~89")), Match.when('Settings', () => __foldkitBrandViewResult((settingsScreenView(model)), "@foldkit/devtools/overlay.js#anonymous~90")), Match.exhaustive)), "@foldkit/devtools/overlay.js#contentView");
    const panelView = (model) => __foldkitBrandViewResult((h.div([
        h.Class(clsx('fixed dt-panel dt-panel-wide bg-dt-bg border rounded-lg flex flex-col overflow-hidden font-mono text-dt', PANEL_POSITION_CLASS[position])),
    ], [
        ...Option.map(maybeBanner, banner => __foldkitBrandViewResult((h.div([
            h.Class('px-3 py-2 border-b text-sm text-dt-muted font-mono shrink-0 leading-snug'),
        ], [banner])), "@foldkit/devtools/overlay.js#anonymous~91")).pipe(Option.toArray),
        headerView(model),
        contentView(model),
        footerView(model),
    ])), "@foldkit/devtools/overlay.js#panelView");
    const interactionBlocker = () => __foldkitBrandViewResult((h.div([h.Class('dt-interaction-blocker')])), "@foldkit/devtools/overlay.js#interactionBlocker");
    return __foldkitBrandViewResult(((model) => __foldkitBrandViewResult((h.div([], [
        ...OptionExt.when(model.isPaused && mode === 'TimeTravel', interactionBlocker()).pipe(Option.toArray),
        ...OptionExt.when(model.isOpen, panelView(model)).pipe(Option.toArray),
        badgeView(model),
    ])), "@foldkit/devtools/overlay.js#anonymous~92")), "@foldkit/devtools/overlay.js#buildOverlayView");
};
// CREATE
const VIEW_TRANSITION_NAME = 'foldkit-devtools';
const VIEW_TRANSITION_STYLE_ID = 'foldkit-devtools-view-transition';
/**
 * Holds the overlay still through an application's View Transitions.
 *
 * The host's `view-transition-name` lifts the overlay out of the page's root
 * snapshot, which is what stops it cross-fading with the page. The browser then
 * gives it its own pair of snapshots and cross-fades those against each other
 * instead. The overlay is identical on both sides of any application render, so
 * rather than rely on that cross-fade being lossless, the outgoing snapshot is
 * hidden and the incoming one held opaque.
 *
 * Only the two snapshots are pinned. The host spans the viewport, so its old
 * and new geometry are identical and the group's animation is already a no-op;
 * there is nothing to gain by overriding it.
 *
 * These pseudo-elements live on the top-level document, which the overlay's own
 * shadow styles cannot reach, so the rule goes in `document.head`.
 */
const installViewTransitionStyle = () => {
    if (document.getElementById(VIEW_TRANSITION_STYLE_ID) !== null) {
        return;
    }
    const style = document.createElement('style');
    style.id = VIEW_TRANSITION_STYLE_ID;
    // NOTE: the UA composites these snapshots with `plus-lighter`, which is
    // right for a cross-fade and wrong for a snapshot held opaque: it adds to
    // the backdrop and washes the overlay out.
    style.textContent = `
::view-transition-old(${VIEW_TRANSITION_NAME}) {
  animation: none;
  opacity: 0;
  mix-blend-mode: normal;
}

::view-transition-new(${VIEW_TRANSITION_NAME}) {
  animation: none;
  opacity: 1;
  mix-blend-mode: normal;
}
`;
    document.head.appendChild(style);
};
const createShadowContainer = () => {
    const existingHost = document.getElementById(DEVTOOLS_HOST_ID);
    if (existingHost) {
        existingHost.remove();
    }
    installViewTransitionStyle();
    const host = document.createElement('div');
    host.id = DEVTOOLS_HOST_ID;
    host.addEventListener('pointerdown', event => {
        const activeElement = document.activeElement;
        if (activeElement !== null &&
            activeElement !== host &&
            activeElement !== document.body) {
            event.preventDefault();
        }
    }, { capture: true });
    // NOTE: the name is set here, not on `:host` alongside every other host
    // property. A `view-transition-name` reaching the host through a shadow
    // `:host` rule computes (`getComputedStyle` reports it) but Chromium does
    // not then capture the element as its own snapshot, so the overlay stays in
    // the page's root snapshot and cross-fades with it. Authored from the light
    // DOM it captures. Observed in Chromium 149 and not checked elsewhere;
    // moving this into the stylesheet reintroduces the fade with no other
    // symptom.
    host.style.viewTransitionName = VIEW_TRANSITION_NAME;
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const styleElement = document.createElement('style');
    styleElement.textContent = overlayStyles;
    shadow.appendChild(styleElement);
    const container = document.createElement('div');
    shadow.appendChild(container);
    return __foldkitBrandViewResult(({ container, shadow }), "@foldkit/devtools/overlay.js#createShadowContainer");
};
export const createOverlay = (store, position, mode, maybeBanner) => __foldkitBrandViewResult((Effect.gen(function* () {
    const { container, shadow } = yield* Effect.acquireRelease(Effect.sync(() => __foldkitBrandViewResult((createShadowContainer()), "@foldkit/devtools/overlay.js#anonymous~95")), createdShadowContainer => __foldkitBrandViewResult((Effect.sync(() => {
        createdShadowContainer.shadow.host.remove();
        document.getElementById(VIEW_TRANSITION_STYLE_ID)?.remove();
    })), "@foldkit/devtools/overlay.js#anonymous~96"));
    container.id = '__foldkit_devtools_overlay__';
    const flags = Effect.gen(function* () {
        const storeState = yield* SubscriptionRef.get(store.stateRef);
        const { isOpen, isFlattened } = yield* readPersistedState;
        return __foldkitBrandViewResult(({
            isOpen,
            isMobile: window.matchMedia(MOBILE_BREAKPOINT_QUERY).matches,
            isFlattened,
            ...toDisplayState(storeState),
        }), "@foldkit/devtools/overlay.js#anonymous~98");
    });
    const init = (flags) => {
        const { isFlattened, ...displayFlags } = flags;
        const sliderMax = flags.entries.length;
        const initialSliderValue = flags.isPaused
            ? hostIndexToSliderValue(flags.pausedAtIndex, flags.startIndex)
            : sliderMax;
        return __foldkitBrandViewResult(({
            model: {
                screen: 'Messages',
                ...displayFlags,
                isFlattened,
                selectedIndex: INIT_INDEX,
                isFollowingLatest: true,
                isFollowingTop: true,
                submodelTags: computeSubmodelTags(flags.entries),
                maybeSubmodelFilter: Option.none(),
                submodelFilterListbox: Listbox.init({
                    id: SUBMODEL_FILTER_ID,
                }),
                maybeInspectedModel: Option.none(),
                maybeInspectedMessage: Option.none(),
                expandedPaths: HashSet.empty(),
                changedPaths: HashSet.empty(),
                affectedPaths: HashSet.empty(),
                copyStates: HashMap.empty(),
                nextCopyRequestId: 0,
                maybePendingScrubIndex: Option.none(),
                inspectorTabs: Tabs.init({ id: INSPECTOR_TABS_ID }),
                activeInspectorTab: 'Model',
                scrubberSlider: Slider.init({
                    id: SCRUBBER_SLIDER_ID,
                    min: 0,
                    max: sliderMax,
                    step: 1,
                }),
                scrubberValue: Slider.snapAndClamp(initialSliderValue, 0, sliderMax, 1),
            },
            commands: Option.toArray(maybeLockScroll(flags.isOpen, flags.isMobile)),
        }), "@foldkit/devtools/overlay.js#init");
    };
    const overlayRuntime = makeElement({
        Model,
        Flags,
        flags,
        init,
        update: makeUpdate(store, shadow, mode),
        view: makeView(position, mode, shadow, maybeBanner),
        container,
        subscriptions: makeOverlaySubscriptions(store, shadow),
        devTools: false,
        freezeModel: false,
    });
    yield* Effect.forkScoped(overlayRuntime.start());
})), "@foldkit/devtools/overlay.js#createOverlay");
