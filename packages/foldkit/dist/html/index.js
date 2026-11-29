import { Array, Context, Data, Effect, Fiber, Function, Option, Predicate, Schema, Stream, } from 'effect';
import { restoreUncontrolledContent, synchronizeControlledDefault, } from '../controlledDomState.js';
import { FOREIGN_REPRESENTABLE_PROPERTIES, assertStyleIsRepresentable, htmlAttributeValue, isHtmlPropertyRepresentable, normalizedStyleProperties, reflectedAttributeName, } from '../domReflection.js';
import { isImeCompositionKeydown } from '../imeComposition.js';
import { MountRuntime, MountTracker, liveViewStateChanges, } from '../mount/index.js';
import { attachOnUnmount, beginReplayUnmountRender, endReplayUnmountRender, flushReplayUnmountsAfterPatchFailure, } from '../onUnmountModule.js';
import { hasTrustedInnerHtml, isClientOnlyProperty, markClientOnlyProperty, markTrustedInnerHtml, unmarkClientOnlyProperty, } from '../propertyProvenance.js';
import { VNodeDataMask, h, vnodeDataMaskKey, } from '../snabbdom/index.js';
import { tagNameFromSelector } from '../tagName.js';
import { isChildAttribute } from './childAttribute.js';
import { checkScheduledLeave, clearDragZoneAfterDrop, getDragZoneState, processDragEnter, processDragLeave, } from './dragZoneTracking.js';
import { clearRuntime, requireBoundaryMappers, requireDispatch, requireMountDispatchResolver, requireRuntimeContext, requireUnmountResolver, setRuntime, } from './runtimeSingleton.js';
import { submodel, } from './submodel.js';
export { createKeyedLazy, createLazy } from './lazy.js';
export { abandonRender as __abandonRender, beginRender as __beginRender, beginRenderTransaction as __beginRenderTransaction, clearKeyedLazyCaches as __clearKeyedLazyCaches, createBoundaryRegistry as __createBoundaryRegistry, endRender as __endRender, } from './boundary.js';
export { childAttributes } from './childAttribute.js';
export { defineView } from './submodel.js';
/** Pushes a dispatch and runtime context frame for the duration of a render.
 *  The runtime calls this immediately before invoking a user `view` and
 *  matches it with {@link __clearRuntime} in a `finally` so an exception
 *  inside view code does not leak the frame to the next render. Test
 *  scaffolding that builds VNodes outside of a real program (Scene, Canvas
 *  view-only tests, Mount tests) uses the same pair. Nested frames are
 *  supported via an internal stack. */
export const __setRuntime = setRuntime;
/** Pops the current dispatch and runtime context frame. Must be paired with a
 *  prior {@link __setRuntime} on the same call stack. */
export const __clearRuntime = clearRuntime;
/** Returns the current dispatch function. Foldkit's `Canvas.view` reads this
 *  to build its synchronous pointer handlers, since it builds VNodes directly
 *  rather than going through the html factory. Most application code never
 *  needs to call this. */
export const __requireDispatch = requireDispatch;
/**
 * The `id` of the DOM element that hosts the Foldkit DevTools shadow root.
 * Defined here (not in `devTools/`) because the `OnBlur` handler below uses it
 * to suppress blur Messages whose `relatedTarget` is this host (i.e. when
 * focus crosses into the DevTools UI). Surfaced publicly through
 * `foldkit/devtools-host` (not `foldkit/html`); the DevTools overlay imports it
 * from there when creating the host element, so the two stay in sync.
 */
export const DEVTOOLS_HOST_ID = 'foldkit-devtools';
/**
 * Tag symbol attached to file-aware event handler functions so Scene test
 * helpers can distinguish `OnFileChange` from `OnChange` (both register on
 * the DOM `change` event) and `OnDropFiles` from `OnDrop` (both register on
 * the DOM `drop` event). Internal implementation detail. Consumer code
 * should never need to reference this directly.
 */
/* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
export const FileHandlerSymbol = Symbol.for('foldkit/html/fileHandler');
const tagAsFileHandler = (handler, tag) => {
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    ;
    handler[FileHandlerSymbol] = tag;
    return handler;
};
const keyboardModifiers = (event) => ({
    shiftKey: event.shiftKey,
    ctrlKey: event.ctrlKey,
    altKey: event.altKey,
    metaKey: event.metaKey,
});
const skipImeCompositionKeydown = (handle) => (event) => {
    if (isImeCompositionKeydown(event)) {
        return;
    }
    handle(event);
};
const inputEventValue = (target) => {
    if (Predicate.hasProperty(target, 'value') &&
        Predicate.isString(target.value)) {
        return target.value;
    }
    if (Predicate.hasProperty(target, 'innerText') &&
        Predicate.isString(target.innerText)) {
        return target.innerText;
    }
    if (Predicate.hasProperty(target, 'textContent') &&
        Predicate.isString(target.textContent)) {
        return target.textContent;
    }
    return '';
};
const isEventTargetCurrentTarget = (event) => event.target === event.currentTarget;
const isDevToolsFocusTarget = (target) => target instanceof Element && target.id === DEVTOOLS_HOST_ID;
const isFocusInsideCurrentTarget = (event) => event.currentTarget instanceof Element &&
    event.relatedTarget instanceof Node &&
    event.currentTarget.contains(event.relatedTarget);
/** Whether an event handler leaves the browser's default action in place or
 *  prevents it synchronously. */
export const DefaultAction = Schema.Literals(['Allow', 'Prevent']);
/** Whether an event continues through its DOM propagation path or stops after
 *  the handlers on its current element have run. */
export const EventPropagation = Schema.Literals(['Bubble', 'Stop']);
/** Declarative controls for an `OnClick` handler. Omitted
 *  fields keep the browser default, allow the click to bubble, and leave focus
 *  unchanged. */
export const ClickOptions = Schema.Struct({
    defaultAction: Schema.optional(DefaultAction),
    propagation: Schema.optional(EventPropagation),
    focusSelector: Schema.optional(Schema.String),
});
/** Text direction for the document root, applied to `dir` on the `<html>`
 *  element. `Auto` defers to the browser's first-strong-character heuristic. */
export const TextDirection = Schema.Literals(['Ltr', 'Rtl', 'Auto']);
const textDirectionAttributes = {
    Ltr: 'ltr',
    Rtl: 'rtl',
    Auto: 'auto',
};
/** Maps a {@link TextDirection} to the lowercase value written to the `dir`
 *  attribute on the `<html>` element. Shared by the client runtime, which sets
 *  it after each render, and server rendering, which stamps it into the served
 *  shell so the direction is correct on first paint. */
export const textDirectionToAttribute = (direction) => textDirectionAttributes[direction];
const onMountStates = new WeakMap();
// NOTE: snabbdom `destroy` hooks fire during the patch that removes an element,
// and the hook on the OLD (being-removed) VNode was built in a prior live
// render, so it cannot tell a live patch from a DevTools time-travel replay on
// its own. Mount Effects get this for free because the replayed tree is built
// with `noOpDispatch`, but the `OnUnmount` destroy hook fires against the prior
// live tree, so the runtime opens this window during a replay render and
// the OnUnmount VDOM module defers dispatching a hygiene Message into live
// history. A successful replay discards those callbacks. Patch-failure recovery
// flushes them because it destroys and later rebuilds the imperative live tree.
/** Opens a replay-render window. The runtime calls this immediately before a
 *  DevTools time-travel render and closes it with {@link __endReplayRender}
 *  afterward, so the `OnUnmount` module can defer live callbacks while the
 *  replayed tree is patched in. Without the gate the callback would
 *  enqueue a hygiene Message into live history during mere inspection of past
 *  state. */
export const __beginReplayRender = beginReplayUnmountRender;
/** Closes the replay-render window opened by {@link __beginReplayRender}. */
export const __endReplayRender = endReplayUnmountRender;
/** Dispatches the live `OnUnmount` callbacks deferred by a replay patch that
 *  failed and forced the runtime to discard the damaged DOM. */
export const __flushReplayUnmountsAfterPatchFailure = flushReplayUnmountsAfterPatchFailure;
/** Key under which the OnMount attribute stamps a `{ name }` marker on the
 *  snabbdom `VNodeData`. Snabbdom passes unknown data fields through without
 *  rendering them to the DOM, so the marker is invisible at runtime but
 *  observable by VNode walkers (Scene tests). */
export const FOLDKIT_MOUNT_KEY = 'foldkitMount';
const { Key, Class, Id, Title, Lang, Dir, Tabindex, Hidden, Contenteditable, Draggable, Accesskey, Translate, Inert, Popover, Popovertarget, Popovertargetaction, OnClick, OnDoubleClick, OnMouseDown, OnMouseUp, OnMouseEnter, OnMouseLeave, OnMouseOver, OnMouseOut, OnMouseMove, OnPointerMove, OnPointerLeave, OnPointerDown, OnPointerUp, OnKeyDown, OnKeyDownPreventDefault, OnKeyDownSelf, OnKeyDownSelfPreventDefault, OnKeyDownFocus, OnKeyUp, OnKeyUpPreventDefault, OnKeyPress, OnFocus, OnBlur, OnFocusEnter, OnFocusLeave, OnInput, OnChange, OnBeforeInput, OnBeforeInputPreventDefault, OnFileChange, OnSubmit, OnReset, OnScroll, OnWheel, OnCopy, OnCut, OnPaste, OnPastePreventDefault, OnCopyText, OnCutText, OnCancel, OnCancelPreventDefault, OnToggle, OnContextMenu, OnDragStart, OnDrag, OnDragEnd, OnDragEnter, OnDragLeave, OnDragOver, AllowDrop, OnDrop, OnDropFiles, OnTouchStart, OnTouchEnd, OnTouchMove, OnTouchCancel, OnAnimationStart, OnAnimationEnd, OnAnimationIteration, OnTransitionEnd, OnLoad, OnError, OnPlay, OnPause, OnEnded, OnTimeUpdate, OnVolumeChange, OnSelect, Value, Checked, Selected, Open, Placeholder, Name, Disabled, Readonly, Required, Autofocus, Spellcheck, Autocorrect, Autocapitalize, InputMode, EnterKeyHint, Multiple, Type, Accept, Autocomplete, Pattern, Maxlength, Minlength, Size, Cols, Rows, Max, Min, Step, For, Href, Src, Alt, Target, Rel, Download, Action, Method, Enctype, Novalidate, Formaction, Formmethod, Formnovalidate, Formtarget, Formenctype, Colspan, Rowspan, Scope, Headers, Span, Start, Reversed, CiteAttr, Datetime, Wrap, List, FormAttr, LabelAttr, ContentAttr, Charset, HttpEquiv, Srcset, Sizes, Loading, Decoding, Fetchpriority, Crossorigin, Referrerpolicy, Integrity, Hreflang, Ping, Sandbox, Allow, Srcdoc, Autoplay, Controls, Loop, Muted, Poster, Preload, Playsinline, High, Low, Optimum, Usemap, Ismap, Role, AriaLabel, AriaLabelledBy, AriaDescribedBy, AriaHidden, AriaExpanded, AriaSelected, AriaChecked, AriaDisabled, AriaRequired, AriaInvalid, AriaLive, AriaControls, AriaCurrent, AriaOrientation, AriaPressed, AriaHasPopup, AriaActiveDescendant, AriaSort, AriaMultiSelectable, AriaModal, AriaBusy, AriaErrorMessage, AriaRoleDescription, AriaAtomic, AriaAutocomplete, AriaColcount, AriaColindex, AriaColspan, AriaDescription, AriaDetails, AriaFlowto, AriaKeyshortcuts, AriaLevel, AriaOwns, AriaPlaceholder, AriaPosinset, AriaReadonly, AriaRelevant, AriaRowcount, AriaRowindex, AriaRowspan, AriaSetsize, AriaValuemax, AriaValuemin, AriaValuenow, AriaValuetext, Attribute, DataAttribute, Style, InnerHTML, ViewBox, Xmlns, Fill, FillRule, ClipRule, Stroke, StrokeWidth, StrokeLinecap, StrokeLinejoin, D, Cx, Cy, R, X, Y, Width, Height, X1, Y1, X2, Y2, Points, Transform, Opacity, StrokeDasharray, StrokeDashoffset, Dx, Dy, Rotate, TextAnchor, DominantBaseline, AlignmentBaseline, BaselineShift, TextLength, LengthAdjust, FontFamily, FontSize, FontWeight, FontStyle, LetterSpacing, WordSpacing, TextDecoration, WritingMode, Rx, Ry, PathLength, FillOpacity, StrokeOpacity, StrokeMiterlimit, PaintOrder, VectorEffect, Color, Visibility, Display, Overflow, PointerEvents, Cursor, ShapeRendering, TextRendering, ImageRendering, ClipPath, Mask, Filter, ClipPathUnits, MaskUnits, MaskContentUnits, FilterUnits, PrimitiveUnits, Offset, StopColor, StopOpacity, GradientUnits, GradientTransform, SpreadMethod, Fx, Fy, Fr, PatternUnits, PatternContentUnits, PatternTransform, MarkerStart, MarkerMid, MarkerEnd, MarkerWidth, MarkerHeight, MarkerUnits, RefX, RefY, Orient, PreserveAspectRatio, Prop, OnCustomEvent, OnMount, OnUnmount, } = Data.taggedEnum();
export { Prop, OnCustomEvent };
const setData = (ctx, key, value) => {
    ctx.data[key] = value;
};
const addVNodeDataMask = (ctx, dataMask) => {
    ctx.data[vnodeDataMaskKey] = (ctx.data[vnodeDataMaskKey] ?? 0) | dataMask;
};
const setModuleData = (ctx, key, value, dataMask) => {
    ctx.data[key] = value;
    addVNodeDataMask(ctx, dataMask);
};
// NOTE: single-key fast paths. The bulk of attribute handlers set exactly
// one prop, attr, or event handler; writing it directly into the vnode data
// avoids allocating a `{ key: value }` literal and merging it per attribute.
const writeDataProp = (ctx, key, value) => {
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    const props = (ctx.data.props ??= {});
    if (key === '__proto__') {
        Object.defineProperty(props, key, {
            configurable: true,
            enumerable: true,
            value,
            writable: true,
        });
    }
    else {
        props[key] = value;
    }
    addVNodeDataMask(ctx, VNodeDataMask.Props);
    return props;
};
// A typed attribute builder writes the DOM property that reflects the HTML
// attribute it is named after, so the server serializer can emit it as that
// attribute even on a custom element, where a same-named component property
// would mean something else entirely. Overwriting a property a generic write
// left behind takes the name back, so the mark always describes the value that
// is actually in the bag. The unmark is a no-op unless a generic write happened
// on this element, which keeps the common path free of any bookkeeping.
const setDataProp = (ctx, key, value) => {
    const props = writeDataProp(ctx, key, value);
    unmarkClientOnlyProperty(props, key);
};
// `Prop` writes a DOM property and claims nothing about what it means: the
// value may be a client-only component property, and the name may collide with
// one an attribute builder owns. `CustomElement.define` property factories
// produce `Prop`, so a declared component property lands here too.
const setClientOnlyDataProp = (ctx, key, value) => {
    const props = writeDataProp(ctx, key, value);
    markClientOnlyProperty(props, key);
};
// NOTE: `h.InnerHTML` marks the value it wrote as markup the view author intends
// to be parsed as HTML, which is what lets the server serializer write it to the
// raw sink. A custom-element property or raw `Prop` named `innerHTML` marks the
// same key client-only instead. The marks are mutually exclusive, so the last
// builder owns the key even when both builders wrote exactly the same string.
const setTrustedInnerHtml = (ctx, value) => {
    const props = writeDataProp(ctx, 'innerHTML', value);
    markTrustedInnerHtml(props, value);
};
const setDataAttr = (ctx, key, value) => {
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    const attrs = (ctx.data.attrs ??= {});
    attrs[key] = value;
    addVNodeDataMask(ctx, VNodeDataMask.Attrs);
};
const addDataOn = (ctx, eventName, handler) => {
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    const on = (ctx.data.on ??= {});
    addVNodeDataMask(ctx, VNodeDataMask.On);
    const existingHandler = on[eventName];
    if (existingHandler === undefined) {
        on[eventName] = handler;
    }
    else {
        // NOTE: chain in registration order, mirroring updateDataOn.
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        const previous = existingHandler;
        on[eventName] = (...args) => {
            previous(...args);
            handler(...args);
        };
    }
};
// Event handlers chain per DOM event in spread order. Without this,
// `Object.assign` would silently drop earlier handlers for the same
// event when a consumer spreads published ChildAttributes alongside
// their own (e.g. `[...attributes.checkbox, h.OnClick(MyMsg())]` would
// drop one of the two click handlers depending on order). Each chained
// handler is invoked synchronously in registration order; if an
// earlier handler throws, later handlers do not run (mirroring native
// exception propagation, not silently swallowing bugs).
const updateDataOn = (ctx, on) => {
    addVNodeDataMask(ctx, VNodeDataMask.On);
    if (ctx.data.on === undefined) {
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        ctx.data.on = on;
        return;
    }
    const existing = ctx.data.on;
    for (const key of Object.keys(on)) {
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        const existingHandler = existing[key];
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        const newHandler = on[key];
        if (existingHandler === undefined) {
            /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
            ;
            existing[key] = newHandler;
        }
        else {
            /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
            ;
            existing[key] = (...args) => {
                existingHandler(...args);
                newHandler(...args);
            };
        }
    }
};
// The values a numeric builder accepts, per property.
//
// The server writes these as attribute text and a browser parses them; the
// client assigns them through the DOM property. The two do not agree
// everywhere. Assigning a negative `maxLength` throws IndexSizeError while the
// attribute parses to -1; `size = 0` throws while the attribute falls back to
// 20; `Infinity` and `NaN` become 0 through the property and the attribute's own
// default through the parser; and past 2^31 the property conversions wrap while
// the attribute clamps.
//
// The bounds below were measured in Chromium: within them, a parsed attribute
// and a direct assignment produce the same property for every builder here.
// Outside them the two disagree or the assignment throws, so the value is
// refused where it is written rather than diverging once served.
const SIGNED_LONG_MAXIMUM = 2147483647;
const SIGNED_LONG_MINIMUM = -SIGNED_LONG_MAXIMUM - 1;
const NUMERIC_PROPERTY_RANGES = {
    cols: { minimum: 0, maximum: SIGNED_LONG_MAXIMUM },
    colSpan: { minimum: 0, maximum: SIGNED_LONG_MAXIMUM },
    maxLength: { minimum: 0, maximum: SIGNED_LONG_MAXIMUM },
    minLength: { minimum: 0, maximum: SIGNED_LONG_MAXIMUM },
    rows: { minimum: 0, maximum: SIGNED_LONG_MAXIMUM },
    rowSpan: { minimum: 0, maximum: SIGNED_LONG_MAXIMUM },
    size: { minimum: 0, maximum: SIGNED_LONG_MAXIMUM },
    span: { minimum: 0, maximum: SIGNED_LONG_MAXIMUM },
    // An ordered list may start anywhere, and negatives agree on both sides.
    start: { minimum: SIGNED_LONG_MINIMUM, maximum: SIGNED_LONG_MAXIMUM },
    // Any element can carry one, and the two sides agree across the whole signed
    // long range. Outside it they part company in a way no value hints at: an
    // out-of-range assignment wraps (2147483648 becomes -2147483648) while the
    // attribute falls back to the element's default, which is 0 on a focusable
    // element and -1 on any other, so the same view yields a focusable served
    // element and an unreachable fresh one.
    tabIndex: { minimum: SIGNED_LONG_MINIMUM, maximum: SIGNED_LONG_MAXIMUM },
};
const numericPropertyRefusal = (propName, value) => `[foldkit] ${propName} was given ${String(value)}, which a browser reads ` +
    'differently depending on whether it arrives as parsed markup or as a ' +
    'property assignment, and which can throw outright when assigned. ';
const setNumericDataProp = (ctx, propName, value) => {
    const range = NUMERIC_PROPERTY_RANGES[propName];
    if (range !== undefined &&
        !(Number.isInteger(value) &&
            value >= range.minimum &&
            value <= range.maximum)) {
        throw new Error(numericPropertyRefusal(propName, value) +
            `Use an integer from ${String(range.minimum)} to ` +
            `${String(range.maximum)}.`);
    }
    setDataProp(ctx, propName, value);
};
const setFiniteNumericDataProp = (ctx, propName, value) => {
    if (!Number.isFinite(value)) {
        throw new Error(numericPropertyRefusal(propName, value) + 'Use a finite number.');
    }
    setDataProp(ctx, propName, value);
};
const updatePropsWithPostpatch = (ctx, propName, value) => {
    setDataProp(ctx, propName, value);
    ctx.getPostpatchProps().push({ propName, value });
};
// NOTE: class strings repeat heavily across elements and renders, so the
// parsed class object is cached per distinct string. Cached objects are
// shared across vnodes; snabbdom's classModule only reads them, and the
// Class handler installs them via `setData` (never merged into), so sharing
// is safe. Class strings interpolated from model data can take unboundedly
// many values, so the cache clears at a size cap instead of retaining every
// string for the page lifetime; the render after a clear re-parses and
// re-caches what it actually uses.
const CLASS_OBJECT_CACHE_LIMIT = 10_000;
const classObjectCache = new Map();
const classObjectFor = (value) => {
    const cached = classObjectCache.get(value);
    if (cached !== undefined) {
        return cached;
    }
    const classObject = {};
    for (const className of value.split(/\s+/)) {
        if (className !== '') {
            classObject[className] = true;
        }
    }
    if (classObjectCache.size >= CLASS_OBJECT_CACHE_LIMIT) {
        classObjectCache.clear();
    }
    classObjectCache.set(value, classObject);
    return classObject;
};
// NOTE: navigation and resource URL attributes (href, src, action,
// formaction) execute script when their scheme is `javascript:` or
// `vbscript:`, so an untrusted value bound to them is an XSS sink. Browsers
// ignore ASCII control characters embedded in a scheme (`java\tscript:`
// still runs), so those are stripped before the scheme is read. A dangerous
// scheme neutralizes to an empty value; every other URL, including relative
// paths, http(s), mailto, tel, and data URLs, passes through unchanged.
const DANGEROUS_URL_SCHEMES = new Set([
    'javascript',
    'vbscript',
]);
const URL_CONTROL_CHARACTERS = /[\u0000-\u001F\u007F-\u009F]/g;
const URL_SCHEME_PATTERN = /^\s*([a-zA-Z][a-zA-Z0-9+.-]*)\s*:/;
const sanitizeUrl = (value) => {
    const match = URL_SCHEME_PATTERN.exec(value.replace(URL_CONTROL_CHARACTERS, ''));
    if (match !== null) {
        const scheme = match[1];
        if (scheme !== undefined &&
            DANGEROUS_URL_SCHEMES.has(scheme.toLowerCase())) {
            return '';
        }
    }
    return value;
};
const attributeHandlers = {
    Key: ({ value }, ctx) => setData(ctx, 'key', value),
    Class: ({ value }, ctx) => setModuleData(ctx, 'class', classObjectFor(value), VNodeDataMask.Class),
    Id: ({ value }, ctx) => setDataProp(ctx, 'id', value),
    Title: ({ value }, ctx) => setDataProp(ctx, 'title', value),
    Lang: ({ value }, ctx) => setDataProp(ctx, 'lang', value),
    Dir: ({ value }, ctx) => setDataProp(ctx, 'dir', value),
    Tabindex: ({ value }, ctx) => setNumericDataProp(ctx, 'tabIndex', value),
    Hidden: ({ value }, ctx) => setDataProp(ctx, 'hidden', value),
    Contenteditable: ({ value }, ctx) => setDataAttr(ctx, 'contenteditable', value),
    Draggable: ({ value }, ctx) => setDataProp(ctx, 'draggable', value),
    Accesskey: ({ value }, ctx) => setDataAttr(ctx, 'accesskey', value),
    Translate: ({ value }, ctx) => setDataAttr(ctx, 'translate', value),
    Inert: ({ value }, ctx) => setDataProp(ctx, 'inert', value),
    Popover: ({ value }, ctx) => setDataAttr(ctx, 'popover', value),
    Popovertarget: ({ value }, ctx) => setDataAttr(ctx, 'popovertarget', value),
    Popovertargetaction: ({ value }, ctx) => setDataAttr(ctx, 'popovertargetaction', value),
    OnClick: ({ message, options }, ctx) => addDataOn(ctx, 'click', (event) => {
        if (options?.defaultAction === 'Prevent') {
            event.preventDefault();
        }
        if (options?.propagation === 'Stop') {
            event.stopPropagation();
        }
        const focusSelector = options?.focusSelector;
        if (focusSelector !== undefined) {
            const focusTarget = document.querySelector(focusSelector);
            if (focusTarget instanceof HTMLElement) {
                focusTarget.focus();
            }
        }
        ctx.dispatch(message);
    }),
    OnDoubleClick: ({ message }, ctx) => addDataOn(ctx, 'dblclick', () => ctx.dispatch(message)),
    OnMouseDown: ({ message }, ctx) => addDataOn(ctx, 'mousedown', () => ctx.dispatch(message)),
    OnMouseUp: ({ message }, ctx) => addDataOn(ctx, 'mouseup', () => ctx.dispatch(message)),
    OnMouseEnter: ({ message }, ctx) => addDataOn(ctx, 'mouseenter', () => ctx.dispatch(message)),
    OnMouseLeave: ({ message }, ctx) => addDataOn(ctx, 'mouseleave', () => ctx.dispatch(message)),
    OnMouseOver: ({ message }, ctx) => addDataOn(ctx, 'mouseover', () => ctx.dispatch(message)),
    OnMouseOut: ({ message }, ctx) => addDataOn(ctx, 'mouseout', () => ctx.dispatch(message)),
    OnMouseMove: ({ message }, ctx) => addDataOn(ctx, 'mousemove', () => ctx.dispatch(message)),
    OnPointerMove: ({ f: toMaybeMessage }, ctx) => updateDataOn(ctx, {
        pointermove: (event) => {
            const maybeMessage = toMaybeMessage(event.screenX, event.screenY, event.pointerType);
            if (Option.isSome(maybeMessage)) {
                ctx.dispatch(maybeMessage.value);
            }
        },
    }),
    OnPointerLeave: ({ f: toMaybeMessage }, ctx) => updateDataOn(ctx, {
        pointerleave: (event) => {
            const maybeMessage = toMaybeMessage(event.pointerType);
            if (Option.isSome(maybeMessage)) {
                ctx.dispatch(maybeMessage.value);
            }
        },
    }),
    OnPointerDown: ({ f: toMaybeMessage }, ctx) => updateDataOn(ctx, {
        pointerdown: (event) => {
            const maybeMessage = toMaybeMessage(event.pointerType, event.button, event.screenX, event.screenY, event.timeStamp, event.clientX, event.clientY, event.pointerId, event.target);
            if (Option.isSome(maybeMessage)) {
                ctx.dispatch(maybeMessage.value);
            }
        },
    }),
    OnPointerUp: ({ f: toMaybeMessage }, ctx) => updateDataOn(ctx, {
        pointerup: (event) => {
            const maybeMessage = toMaybeMessage(event.screenX, event.screenY, event.pointerType, event.timeStamp);
            if (Option.isSome(maybeMessage)) {
                ctx.dispatch(maybeMessage.value);
            }
        },
    }),
    OnKeyDown: ({ f: toMessage }, ctx) => updateDataOn(ctx, {
        keydown: skipImeCompositionKeydown(event => {
            ctx.dispatch(toMessage(event.key, keyboardModifiers(event)));
        }),
    }),
    OnKeyDownPreventDefault: ({ f: toMaybeMessage }, ctx) => updateDataOn(ctx, {
        keydown: skipImeCompositionKeydown(event => {
            const maybeMessage = toMaybeMessage(event.key, keyboardModifiers(event));
            if (Option.isSome(maybeMessage)) {
                event.preventDefault();
                ctx.dispatch(maybeMessage.value);
            }
        }),
    }),
    OnKeyDownSelf: ({ f: toMessage }, ctx) => updateDataOn(ctx, {
        keydown: skipImeCompositionKeydown(event => {
            if (isEventTargetCurrentTarget(event)) {
                ctx.dispatch(toMessage(event.key, keyboardModifiers(event)));
            }
        }),
    }),
    OnKeyDownSelfPreventDefault: ({ f: toMaybeMessage }, ctx) => updateDataOn(ctx, {
        keydown: skipImeCompositionKeydown(event => {
            if (!isEventTargetCurrentTarget(event)) {
                return;
            }
            const maybeMessage = toMaybeMessage(event.key, keyboardModifiers(event));
            if (Option.isSome(maybeMessage)) {
                event.preventDefault();
                ctx.dispatch(maybeMessage.value);
            }
        }),
    }),
    OnKeyDownFocus: ({ f: toMaybeFocusAndMessage }, ctx) => updateDataOn(ctx, {
        keydown: skipImeCompositionKeydown(event => {
            const maybeResult = toMaybeFocusAndMessage(event.key, keyboardModifiers(event));
            if (Option.isSome(maybeResult)) {
                event.preventDefault();
                const { focusSelector, message } = maybeResult.value;
                const focusTarget = document.querySelector(focusSelector);
                if (focusTarget instanceof HTMLElement) {
                    focusTarget.focus();
                }
                ctx.dispatch(message);
            }
        }),
    }),
    OnKeyUp: ({ f: toMessage }, ctx) => updateDataOn(ctx, {
        keyup: (event) => ctx.dispatch(toMessage(event.key, keyboardModifiers(event))),
    }),
    OnKeyUpPreventDefault: ({ f: toMaybeMessage }, ctx) => updateDataOn(ctx, {
        keyup: (event) => {
            const maybeMessage = toMaybeMessage(event.key, keyboardModifiers(event));
            if (Option.isSome(maybeMessage)) {
                event.preventDefault();
                ctx.dispatch(maybeMessage.value);
            }
        },
    }),
    OnKeyPress: ({ f: toMessage }, ctx) => updateDataOn(ctx, {
        keypress: (event) => ctx.dispatch(toMessage(event.key, keyboardModifiers(event))),
    }),
    OnFocus: ({ message }, ctx) => addDataOn(ctx, 'focus', () => ctx.dispatch(message)),
    OnBlur: ({ message }, ctx) => updateDataOn(ctx, {
        blur: (event) => {
            if (isDevToolsFocusTarget(event.relatedTarget)) {
                return;
            }
            ctx.dispatch(message);
        },
    }),
    OnFocusEnter: ({ message }, ctx) => updateDataOn(ctx, {
        focusin: (event) => {
            if (!isFocusInsideCurrentTarget(event)) {
                ctx.dispatch(message);
            }
        },
    }),
    OnFocusLeave: ({ message }, ctx) => updateDataOn(ctx, {
        focusout: (event) => {
            if (!isFocusInsideCurrentTarget(event)) {
                ctx.dispatch(message);
            }
        },
    }),
    OnInput: ({ f: toMessage }, ctx) => updateDataOn(ctx, {
        input: (event) => ctx.dispatch(toMessage(inputEventValue(event.target))),
    }),
    OnChange: ({ f: toMessage }, ctx) => updateDataOn(ctx, {
        change: (event) => ctx.dispatch(toMessage(inputEventValue(event.target))),
    }),
    OnBeforeInput: ({ f: toMessage }, ctx) => updateDataOn(ctx, {
        beforeinput: (event) => ctx.dispatch(toMessage(event.inputType, Option.fromNullishOr(event.data))),
    }),
    OnBeforeInputPreventDefault: ({ f: toMaybeMessage }, ctx) => updateDataOn(ctx, {
        beforeinput: (event) => {
            if (!event.cancelable) {
                return;
            }
            const maybeMessage = toMaybeMessage(event.inputType, Option.fromNullishOr(event.data));
            if (Option.isSome(maybeMessage)) {
                event.preventDefault();
                ctx.dispatch(maybeMessage.value);
            }
        },
    }),
    OnFileChange: ({ f: toMessage }, ctx) => updateDataOn(ctx, {
        change: tagAsFileHandler((event) => {
            /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
            const target = event.target;
            const files = target.files
                ? Array.fromIterable(target.files)
                : Array.empty();
            target.value = '';
            ctx.dispatch(toMessage(files));
        }, 'OnFileChange'),
    }),
    OnSubmit: ({ message }, ctx) => updateDataOn(ctx, {
        submit: (event) => {
            event.preventDefault();
            ctx.dispatch(message);
        },
    }),
    OnReset: ({ message }, ctx) => addDataOn(ctx, 'reset', () => ctx.dispatch(message)),
    OnScroll: ({ f: toMessage }, ctx) => updateDataOn(ctx, {
        scroll: (event) => 
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        ctx.dispatch(toMessage(event.target.scrollTop)),
    }),
    OnWheel: ({ message }, ctx) => addDataOn(ctx, 'wheel', () => ctx.dispatch(message)),
    OnCopy: ({ message }, ctx) => addDataOn(ctx, 'copy', () => ctx.dispatch(message)),
    OnCut: ({ message }, ctx) => addDataOn(ctx, 'cut', () => ctx.dispatch(message)),
    OnPaste: ({ message }, ctx) => addDataOn(ctx, 'paste', () => ctx.dispatch(message)),
    OnPastePreventDefault: ({ f: toMaybeMessage }, ctx) => updateDataOn(ctx, {
        paste: (event) => {
            const text = event.clipboardData?.getData('text/plain') ?? '';
            const maybeMessage = toMaybeMessage(text);
            if (Option.isSome(maybeMessage)) {
                event.preventDefault();
                ctx.dispatch(maybeMessage.value);
            }
        },
    }),
    OnCopyText: ({ text }, ctx) => updateDataOn(ctx, {
        copy: (event) => {
            if (event.clipboardData) {
                event.clipboardData.setData('text/plain', text);
                event.preventDefault();
            }
        },
    }),
    OnCutText: ({ text, message }, ctx) => updateDataOn(ctx, {
        cut: (event) => {
            if (event.clipboardData) {
                event.clipboardData.setData('text/plain', text);
                event.preventDefault();
                ctx.dispatch(message);
            }
        },
    }),
    OnCancel: ({ message }, ctx) => updateDataOn(ctx, {
        cancel: (event) => {
            event.preventDefault();
            ctx.dispatch(message);
        },
    }),
    OnCancelPreventDefault: ({ maybeCustomEventMessage }, ctx) => updateDataOn(ctx, {
        cancel: (event) => {
            event.preventDefault();
            if (event instanceof CustomEvent &&
                Option.isSome(maybeCustomEventMessage)) {
                ctx.dispatch(maybeCustomEventMessage.value);
            }
        },
    }),
    OnToggle: ({ f: toMessage }, ctx) => updateDataOn(ctx, {
        toggle: event => 
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        ctx.dispatch(toMessage(event.target.open)),
    }),
    OnContextMenu: ({ message }, ctx) => updateDataOn(ctx, {
        contextmenu: (event) => {
            event.preventDefault();
            ctx.dispatch(message);
        },
    }),
    OnDragStart: ({ message }, ctx) => addDataOn(ctx, 'dragstart', () => ctx.dispatch(message)),
    OnDrag: ({ message }, ctx) => addDataOn(ctx, 'drag', () => ctx.dispatch(message)),
    OnDragEnd: ({ message }, ctx) => addDataOn(ctx, 'dragend', () => ctx.dispatch(message)),
    OnDragEnter: ({ message }, ctx) => updateDataOn(ctx, {
        dragenter: (event) => {
            event.preventDefault();
            const zone = event.currentTarget;
            if (!(zone instanceof Element)) {
                ctx.dispatch(message);
                return;
            }
            const state = getDragZoneState(zone);
            if (processDragEnter(state, zone, event.target)) {
                ctx.dispatch(message);
            }
        },
    }),
    OnDragLeave: ({ message }, ctx) => updateDataOn(ctx, {
        dragleave: (event) => {
            const zone = event.currentTarget;
            if (!(zone instanceof Element)) {
                ctx.dispatch(message);
                return;
            }
            const state = getDragZoneState(zone);
            if (processDragLeave(state, zone, event.target) === 'schedule') {
                queueMicrotask(() => {
                    if (checkScheduledLeave(state)) {
                        ctx.dispatch(message);
                    }
                });
            }
        },
    }),
    OnDragOver: ({ message }, ctx) => updateDataOn(ctx, {
        dragover: (event) => {
            event.preventDefault();
            ctx.dispatch(message);
        },
    }),
    AllowDrop: (_attribute, ctx) => updateDataOn(ctx, {
        dragover: (event) => {
            event.preventDefault();
        },
    }),
    OnDrop: ({ message }, ctx) => updateDataOn(ctx, {
        drop: (event) => {
            event.preventDefault();
            const zone = event.currentTarget;
            if (zone instanceof Element) {
                clearDragZoneAfterDrop(zone);
            }
            ctx.dispatch(message);
        },
    }),
    OnDropFiles: ({ f: toMessage }, ctx) => updateDataOn(ctx, {
        drop: tagAsFileHandler((event) => {
            event.preventDefault();
            /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
            const dragEvent = event;
            const zone = dragEvent.currentTarget;
            if (zone instanceof Element) {
                clearDragZoneAfterDrop(zone);
            }
            const files = dragEvent.dataTransfer?.files
                ? Array.fromIterable(dragEvent.dataTransfer.files)
                : Array.empty();
            ctx.dispatch(toMessage(files));
        }, 'OnDropFiles'),
    }),
    OnTouchStart: ({ message }, ctx) => addDataOn(ctx, 'touchstart', () => ctx.dispatch(message)),
    OnTouchEnd: ({ message }, ctx) => addDataOn(ctx, 'touchend', () => ctx.dispatch(message)),
    OnTouchMove: ({ message }, ctx) => addDataOn(ctx, 'touchmove', () => ctx.dispatch(message)),
    OnTouchCancel: ({ message }, ctx) => addDataOn(ctx, 'touchcancel', () => ctx.dispatch(message)),
    OnAnimationStart: ({ message }, ctx) => addDataOn(ctx, 'animationstart', () => ctx.dispatch(message)),
    OnAnimationEnd: ({ message }, ctx) => addDataOn(ctx, 'animationend', () => ctx.dispatch(message)),
    OnAnimationIteration: ({ message }, ctx) => addDataOn(ctx, 'animationiteration', () => ctx.dispatch(message)),
    OnTransitionEnd: ({ message }, ctx) => addDataOn(ctx, 'transitionend', () => ctx.dispatch(message)),
    OnLoad: ({ message }, ctx) => addDataOn(ctx, 'load', () => ctx.dispatch(message)),
    OnError: ({ message }, ctx) => addDataOn(ctx, 'error', () => ctx.dispatch(message)),
    OnPlay: ({ message }, ctx) => addDataOn(ctx, 'play', () => ctx.dispatch(message)),
    OnPause: ({ message }, ctx) => addDataOn(ctx, 'pause', () => ctx.dispatch(message)),
    OnEnded: ({ message }, ctx) => addDataOn(ctx, 'ended', () => ctx.dispatch(message)),
    OnTimeUpdate: ({ message }, ctx) => addDataOn(ctx, 'timeupdate', () => ctx.dispatch(message)),
    OnVolumeChange: ({ message }, ctx) => addDataOn(ctx, 'volumechange', () => ctx.dispatch(message)),
    OnSelect: ({ message }, ctx) => addDataOn(ctx, 'select', () => ctx.dispatch(message)),
    Value: ({ value }, ctx) => updatePropsWithPostpatch(ctx, 'value', value),
    Checked: ({ value }, ctx) => updatePropsWithPostpatch(ctx, 'checked', value),
    Selected: ({ value }, ctx) => updatePropsWithPostpatch(ctx, 'selected', value),
    Open: ({ value }, ctx) => updatePropsWithPostpatch(ctx, 'open', value),
    Placeholder: ({ value }, ctx) => setDataProp(ctx, 'placeholder', value),
    Name: ({ value }, ctx) => setDataProp(ctx, 'name', value),
    Disabled: ({ value }, ctx) => setDataProp(ctx, 'disabled', value),
    Readonly: ({ value }, ctx) => setDataProp(ctx, 'readOnly', value),
    Required: ({ value }, ctx) => setDataProp(ctx, 'required', value),
    Autofocus: ({ value }, ctx) => setDataProp(ctx, 'autofocus', value),
    Spellcheck: ({ value }, ctx) => setDataAttr(ctx, 'spellcheck', value.toString()),
    Autocorrect: ({ value }, ctx) => setDataAttr(ctx, 'autocorrect', value),
    Autocapitalize: ({ value }, ctx) => setDataAttr(ctx, 'autocapitalize', value),
    InputMode: ({ value }, ctx) => setDataAttr(ctx, 'inputmode', value),
    EnterKeyHint: ({ value }, ctx) => setDataAttr(ctx, 'enterkeyhint', value),
    Multiple: ({ value }, ctx) => setDataProp(ctx, 'multiple', value),
    Type: ({ value }, ctx) => setDataProp(ctx, 'type', value),
    Accept: ({ value }, ctx) => setDataProp(ctx, 'accept', value),
    Autocomplete: ({ value }, ctx) => setDataProp(ctx, 'autocomplete', value),
    Pattern: ({ value }, ctx) => setDataProp(ctx, 'pattern', value),
    Maxlength: ({ value }, ctx) => setNumericDataProp(ctx, 'maxLength', value),
    Minlength: ({ value }, ctx) => setNumericDataProp(ctx, 'minLength', value),
    Size: ({ value }, ctx) => setNumericDataProp(ctx, 'size', value),
    Cols: ({ value }, ctx) => setNumericDataProp(ctx, 'cols', value),
    Rows: ({ value }, ctx) => setNumericDataProp(ctx, 'rows', value),
    Max: ({ value }, ctx) => setDataProp(ctx, 'max', value),
    Min: ({ value }, ctx) => setDataProp(ctx, 'min', value),
    Step: ({ value }, ctx) => setDataProp(ctx, 'step', value),
    For: ({ value }, ctx) => setDataProp(ctx, 'htmlFor', value),
    Href: ({ value }, ctx) => setDataProp(ctx, 'href', sanitizeUrl(value)),
    Src: ({ value }, ctx) => setDataProp(ctx, 'src', sanitizeUrl(value)),
    Alt: ({ value }, ctx) => setDataProp(ctx, 'alt', value),
    Target: ({ value }, ctx) => setDataProp(ctx, 'target', value),
    Rel: ({ value }, ctx) => setDataProp(ctx, 'rel', value),
    Download: ({ value }, ctx) => setDataProp(ctx, 'download', value),
    Action: ({ value }, ctx) => setDataProp(ctx, 'action', sanitizeUrl(value)),
    Method: ({ value }, ctx) => setDataProp(ctx, 'method', value),
    Enctype: ({ value }, ctx) => setDataProp(ctx, 'enctype', value),
    Novalidate: ({ value }, ctx) => setDataProp(ctx, 'noValidate', value),
    Formaction: ({ value }, ctx) => setDataProp(ctx, 'formAction', sanitizeUrl(value)),
    Formmethod: ({ value }, ctx) => setDataProp(ctx, 'formMethod', value),
    Formnovalidate: ({ value }, ctx) => setDataProp(ctx, 'formNoValidate', value),
    Formtarget: ({ value }, ctx) => setDataProp(ctx, 'formTarget', value),
    Formenctype: ({ value }, ctx) => setDataProp(ctx, 'formEnctype', value),
    Colspan: ({ value }, ctx) => setNumericDataProp(ctx, 'colSpan', value),
    Rowspan: ({ value }, ctx) => setNumericDataProp(ctx, 'rowSpan', value),
    Scope: ({ value }, ctx) => setDataAttr(ctx, 'scope', value),
    Headers: ({ value }, ctx) => setDataAttr(ctx, 'headers', value),
    Span: ({ value }, ctx) => setNumericDataProp(ctx, 'span', value),
    Start: ({ value }, ctx) => setNumericDataProp(ctx, 'start', value),
    Reversed: ({ value }, ctx) => setDataProp(ctx, 'reversed', value),
    CiteAttr: ({ value }, ctx) => setDataProp(ctx, 'cite', value),
    Datetime: ({ value }, ctx) => setDataProp(ctx, 'dateTime', value),
    Wrap: ({ value }, ctx) => setDataProp(ctx, 'wrap', value),
    List: ({ value }, ctx) => setDataAttr(ctx, 'list', value),
    FormAttr: ({ value }, ctx) => setDataAttr(ctx, 'form', value),
    LabelAttr: ({ value }, ctx) => setDataProp(ctx, 'label', value),
    ContentAttr: ({ value }, ctx) => setDataAttr(ctx, 'content', value),
    Charset: ({ value }, ctx) => setDataAttr(ctx, 'charset', value),
    HttpEquiv: ({ value }, ctx) => setDataAttr(ctx, 'http-equiv', value),
    Srcset: ({ value }, ctx) => setDataAttr(ctx, 'srcset', value),
    Sizes: ({ value }, ctx) => setDataAttr(ctx, 'sizes', value),
    Loading: ({ value }, ctx) => setDataAttr(ctx, 'loading', value),
    Decoding: ({ value }, ctx) => setDataAttr(ctx, 'decoding', value),
    Fetchpriority: ({ value }, ctx) => setDataAttr(ctx, 'fetchpriority', value),
    Crossorigin: ({ value }, ctx) => setDataAttr(ctx, 'crossorigin', value),
    Referrerpolicy: ({ value }, ctx) => setDataAttr(ctx, 'referrerpolicy', value),
    Integrity: ({ value }, ctx) => setDataAttr(ctx, 'integrity', value),
    Hreflang: ({ value }, ctx) => setDataAttr(ctx, 'hreflang', value),
    Ping: ({ value }, ctx) => setDataAttr(ctx, 'ping', value),
    Sandbox: ({ value }, ctx) => setDataAttr(ctx, 'sandbox', value),
    Allow: ({ value }, ctx) => setDataAttr(ctx, 'allow', value),
    Srcdoc: ({ value }, ctx) => setDataAttr(ctx, 'srcdoc', value),
    Autoplay: ({ value }, ctx) => setDataProp(ctx, 'autoplay', value),
    Controls: ({ value }, ctx) => setDataProp(ctx, 'controls', value),
    Loop: ({ value }, ctx) => setDataProp(ctx, 'loop', value),
    Muted: ({ value }, ctx) => updatePropsWithPostpatch(ctx, 'muted', value),
    Poster: ({ value }, ctx) => setDataProp(ctx, 'poster', value),
    Preload: ({ value }, ctx) => setDataProp(ctx, 'preload', value),
    Playsinline: ({ value }, ctx) => setDataProp(ctx, 'playsInline', value),
    High: ({ value }, ctx) => setFiniteNumericDataProp(ctx, 'high', value),
    Low: ({ value }, ctx) => setFiniteNumericDataProp(ctx, 'low', value),
    Optimum: ({ value }, ctx) => setFiniteNumericDataProp(ctx, 'optimum', value),
    Usemap: ({ value }, ctx) => setDataAttr(ctx, 'usemap', value),
    Ismap: ({ value }, ctx) => setDataProp(ctx, 'isMap', value),
    Role: ({ value }, ctx) => setDataAttr(ctx, 'role', value),
    AriaLabel: ({ value }, ctx) => setDataAttr(ctx, 'aria-label', value),
    AriaLabelledBy: ({ value }, ctx) => setDataAttr(ctx, 'aria-labelledby', value),
    AriaDescribedBy: ({ value }, ctx) => setDataAttr(ctx, 'aria-describedby', value),
    AriaHidden: ({ value }, ctx) => setDataAttr(ctx, 'aria-hidden', value.toString()),
    AriaExpanded: ({ value }, ctx) => setDataAttr(ctx, 'aria-expanded', value.toString()),
    AriaSelected: ({ value }, ctx) => setDataAttr(ctx, 'aria-selected', value.toString()),
    AriaChecked: ({ value }, ctx) => setDataAttr(ctx, 'aria-checked', value.toString()),
    AriaDisabled: ({ value }, ctx) => setDataAttr(ctx, 'aria-disabled', value.toString()),
    AriaRequired: ({ value }, ctx) => setDataAttr(ctx, 'aria-required', value.toString()),
    AriaInvalid: ({ value }, ctx) => setDataAttr(ctx, 'aria-invalid', value.toString()),
    AriaLive: ({ value }, ctx) => setDataAttr(ctx, 'aria-live', value),
    AriaControls: ({ value }, ctx) => setDataAttr(ctx, 'aria-controls', value),
    AriaCurrent: ({ value }, ctx) => setDataAttr(ctx, 'aria-current', value),
    AriaOrientation: ({ value }, ctx) => setDataAttr(ctx, 'aria-orientation', value),
    AriaPressed: ({ value }, ctx) => setDataAttr(ctx, 'aria-pressed', value),
    AriaHasPopup: ({ value }, ctx) => setDataAttr(ctx, 'aria-haspopup', value),
    AriaActiveDescendant: ({ value }, ctx) => setDataAttr(ctx, 'aria-activedescendant', value),
    AriaSort: ({ value }, ctx) => setDataAttr(ctx, 'aria-sort', value),
    AriaMultiSelectable: ({ value }, ctx) => setDataAttr(ctx, 'aria-multiselectable', value.toString()),
    AriaModal: ({ value }, ctx) => setDataAttr(ctx, 'aria-modal', value.toString()),
    AriaBusy: ({ value }, ctx) => setDataAttr(ctx, 'aria-busy', value.toString()),
    AriaErrorMessage: ({ value }, ctx) => setDataAttr(ctx, 'aria-errormessage', value),
    AriaRoleDescription: ({ value }, ctx) => setDataAttr(ctx, 'aria-roledescription', value),
    AriaAtomic: ({ value }, ctx) => setDataAttr(ctx, 'aria-atomic', value.toString()),
    AriaAutocomplete: ({ value }, ctx) => setDataAttr(ctx, 'aria-autocomplete', value),
    AriaColcount: ({ value }, ctx) => setDataAttr(ctx, 'aria-colcount', value.toString()),
    AriaColindex: ({ value }, ctx) => setDataAttr(ctx, 'aria-colindex', value.toString()),
    AriaColspan: ({ value }, ctx) => setDataAttr(ctx, 'aria-colspan', value.toString()),
    AriaDescription: ({ value }, ctx) => setDataAttr(ctx, 'aria-description', value),
    AriaDetails: ({ value }, ctx) => setDataAttr(ctx, 'aria-details', value),
    AriaFlowto: ({ value }, ctx) => setDataAttr(ctx, 'aria-flowto', value),
    AriaKeyshortcuts: ({ value }, ctx) => setDataAttr(ctx, 'aria-keyshortcuts', value),
    AriaLevel: ({ value }, ctx) => setDataAttr(ctx, 'aria-level', value.toString()),
    AriaOwns: ({ value }, ctx) => setDataAttr(ctx, 'aria-owns', value),
    AriaPlaceholder: ({ value }, ctx) => setDataAttr(ctx, 'aria-placeholder', value),
    AriaPosinset: ({ value }, ctx) => setDataAttr(ctx, 'aria-posinset', value.toString()),
    AriaReadonly: ({ value }, ctx) => setDataAttr(ctx, 'aria-readonly', value.toString()),
    AriaRelevant: ({ value }, ctx) => setDataAttr(ctx, 'aria-relevant', value),
    AriaRowcount: ({ value }, ctx) => setDataAttr(ctx, 'aria-rowcount', value.toString()),
    AriaRowindex: ({ value }, ctx) => setDataAttr(ctx, 'aria-rowindex', value.toString()),
    AriaRowspan: ({ value }, ctx) => setDataAttr(ctx, 'aria-rowspan', value.toString()),
    AriaSetsize: ({ value }, ctx) => setDataAttr(ctx, 'aria-setsize', value.toString()),
    AriaValuemax: ({ value }, ctx) => setDataAttr(ctx, 'aria-valuemax', value.toString()),
    AriaValuemin: ({ value }, ctx) => setDataAttr(ctx, 'aria-valuemin', value.toString()),
    AriaValuenow: ({ value }, ctx) => setDataAttr(ctx, 'aria-valuenow', value.toString()),
    AriaValuetext: ({ value }, ctx) => setDataAttr(ctx, 'aria-valuetext', value),
    Attribute: ({ key, value }, ctx) => setDataAttr(ctx, key, value),
    DataAttribute: ({ key, value }, ctx) => setDataAttr(ctx, `data-${key}`, value),
    Style: ({ value }, ctx) => setModuleData(ctx, 'style', normalizedStyleProperties(value), VNodeDataMask.Style),
    InnerHTML: ({ value }, ctx) => setTrustedInnerHtml(ctx, value),
    ViewBox: ({ value }, ctx) => setDataAttr(ctx, 'viewBox', value),
    Xmlns: ({ value }, ctx) => setDataAttr(ctx, 'xmlns', value),
    Fill: ({ value }, ctx) => setDataAttr(ctx, 'fill', value),
    FillRule: ({ value }, ctx) => setDataAttr(ctx, 'fill-rule', value),
    ClipRule: ({ value }, ctx) => setDataAttr(ctx, 'clip-rule', value),
    Stroke: ({ value }, ctx) => setDataAttr(ctx, 'stroke', value),
    StrokeWidth: ({ value }, ctx) => setDataAttr(ctx, 'stroke-width', value),
    StrokeLinecap: ({ value }, ctx) => setDataAttr(ctx, 'stroke-linecap', value),
    StrokeLinejoin: ({ value }, ctx) => setDataAttr(ctx, 'stroke-linejoin', value),
    D: ({ value }, ctx) => setDataAttr(ctx, 'd', value),
    Cx: ({ value }, ctx) => setDataAttr(ctx, 'cx', value),
    Cy: ({ value }, ctx) => setDataAttr(ctx, 'cy', value),
    R: ({ value }, ctx) => setDataAttr(ctx, 'r', value),
    X: ({ value }, ctx) => setDataAttr(ctx, 'x', value),
    Y: ({ value }, ctx) => setDataAttr(ctx, 'y', value),
    Width: ({ value }, ctx) => setDataAttr(ctx, 'width', value),
    Height: ({ value }, ctx) => setDataAttr(ctx, 'height', value),
    X1: ({ value }, ctx) => setDataAttr(ctx, 'x1', value),
    Y1: ({ value }, ctx) => setDataAttr(ctx, 'y1', value),
    X2: ({ value }, ctx) => setDataAttr(ctx, 'x2', value),
    Y2: ({ value }, ctx) => setDataAttr(ctx, 'y2', value),
    Points: ({ value }, ctx) => setDataAttr(ctx, 'points', value),
    Transform: ({ value }, ctx) => setDataAttr(ctx, 'transform', value),
    Opacity: ({ value }, ctx) => setDataAttr(ctx, 'opacity', value),
    StrokeDasharray: ({ value }, ctx) => setDataAttr(ctx, 'stroke-dasharray', value),
    StrokeDashoffset: ({ value }, ctx) => setDataAttr(ctx, 'stroke-dashoffset', value),
    Dx: ({ value }, ctx) => setDataAttr(ctx, 'dx', value),
    Dy: ({ value }, ctx) => setDataAttr(ctx, 'dy', value),
    Rotate: ({ value }, ctx) => setDataAttr(ctx, 'rotate', value),
    TextAnchor: ({ value }, ctx) => setDataAttr(ctx, 'text-anchor', value),
    DominantBaseline: ({ value }, ctx) => setDataAttr(ctx, 'dominant-baseline', value),
    AlignmentBaseline: ({ value }, ctx) => setDataAttr(ctx, 'alignment-baseline', value),
    BaselineShift: ({ value }, ctx) => setDataAttr(ctx, 'baseline-shift', value),
    TextLength: ({ value }, ctx) => setDataAttr(ctx, 'textLength', value),
    LengthAdjust: ({ value }, ctx) => setDataAttr(ctx, 'lengthAdjust', value),
    FontFamily: ({ value }, ctx) => setDataAttr(ctx, 'font-family', value),
    FontSize: ({ value }, ctx) => setDataAttr(ctx, 'font-size', value),
    FontWeight: ({ value }, ctx) => setDataAttr(ctx, 'font-weight', value),
    FontStyle: ({ value }, ctx) => setDataAttr(ctx, 'font-style', value),
    LetterSpacing: ({ value }, ctx) => setDataAttr(ctx, 'letter-spacing', value),
    WordSpacing: ({ value }, ctx) => setDataAttr(ctx, 'word-spacing', value),
    TextDecoration: ({ value }, ctx) => setDataAttr(ctx, 'text-decoration', value),
    WritingMode: ({ value }, ctx) => setDataAttr(ctx, 'writing-mode', value),
    Rx: ({ value }, ctx) => setDataAttr(ctx, 'rx', value),
    Ry: ({ value }, ctx) => setDataAttr(ctx, 'ry', value),
    PathLength: ({ value }, ctx) => setDataAttr(ctx, 'pathLength', value),
    FillOpacity: ({ value }, ctx) => setDataAttr(ctx, 'fill-opacity', value),
    StrokeOpacity: ({ value }, ctx) => setDataAttr(ctx, 'stroke-opacity', value),
    StrokeMiterlimit: ({ value }, ctx) => setDataAttr(ctx, 'stroke-miterlimit', value),
    PaintOrder: ({ value }, ctx) => setDataAttr(ctx, 'paint-order', value),
    VectorEffect: ({ value }, ctx) => setDataAttr(ctx, 'vector-effect', value),
    Color: ({ value }, ctx) => setDataAttr(ctx, 'color', value),
    Visibility: ({ value }, ctx) => setDataAttr(ctx, 'visibility', value),
    Display: ({ value }, ctx) => setDataAttr(ctx, 'display', value),
    Overflow: ({ value }, ctx) => setDataAttr(ctx, 'overflow', value),
    PointerEvents: ({ value }, ctx) => setDataAttr(ctx, 'pointer-events', value),
    Cursor: ({ value }, ctx) => setDataAttr(ctx, 'cursor', value),
    ShapeRendering: ({ value }, ctx) => setDataAttr(ctx, 'shape-rendering', value),
    TextRendering: ({ value }, ctx) => setDataAttr(ctx, 'text-rendering', value),
    ImageRendering: ({ value }, ctx) => setDataAttr(ctx, 'image-rendering', value),
    ClipPath: ({ value }, ctx) => setDataAttr(ctx, 'clip-path', value),
    Mask: ({ value }, ctx) => setDataAttr(ctx, 'mask', value),
    Filter: ({ value }, ctx) => setDataAttr(ctx, 'filter', value),
    ClipPathUnits: ({ value }, ctx) => setDataAttr(ctx, 'clipPathUnits', value),
    MaskUnits: ({ value }, ctx) => setDataAttr(ctx, 'maskUnits', value),
    MaskContentUnits: ({ value }, ctx) => setDataAttr(ctx, 'maskContentUnits', value),
    FilterUnits: ({ value }, ctx) => setDataAttr(ctx, 'filterUnits', value),
    PrimitiveUnits: ({ value }, ctx) => setDataAttr(ctx, 'primitiveUnits', value),
    Offset: ({ value }, ctx) => setDataAttr(ctx, 'offset', value),
    StopColor: ({ value }, ctx) => setDataAttr(ctx, 'stop-color', value),
    StopOpacity: ({ value }, ctx) => setDataAttr(ctx, 'stop-opacity', value),
    GradientUnits: ({ value }, ctx) => setDataAttr(ctx, 'gradientUnits', value),
    GradientTransform: ({ value }, ctx) => setDataAttr(ctx, 'gradientTransform', value),
    SpreadMethod: ({ value }, ctx) => setDataAttr(ctx, 'spreadMethod', value),
    Fx: ({ value }, ctx) => setDataAttr(ctx, 'fx', value),
    Fy: ({ value }, ctx) => setDataAttr(ctx, 'fy', value),
    Fr: ({ value }, ctx) => setDataAttr(ctx, 'fr', value),
    PatternUnits: ({ value }, ctx) => setDataAttr(ctx, 'patternUnits', value),
    PatternContentUnits: ({ value }, ctx) => setDataAttr(ctx, 'patternContentUnits', value),
    PatternTransform: ({ value }, ctx) => setDataAttr(ctx, 'patternTransform', value),
    MarkerStart: ({ value }, ctx) => setDataAttr(ctx, 'marker-start', value),
    MarkerMid: ({ value }, ctx) => setDataAttr(ctx, 'marker-mid', value),
    MarkerEnd: ({ value }, ctx) => setDataAttr(ctx, 'marker-end', value),
    MarkerWidth: ({ value }, ctx) => setDataAttr(ctx, 'markerWidth', value),
    MarkerHeight: ({ value }, ctx) => setDataAttr(ctx, 'markerHeight', value),
    MarkerUnits: ({ value }, ctx) => setDataAttr(ctx, 'markerUnits', value),
    RefX: ({ value }, ctx) => setDataAttr(ctx, 'refX', value),
    RefY: ({ value }, ctx) => setDataAttr(ctx, 'refY', value),
    Orient: ({ value }, ctx) => setDataAttr(ctx, 'orient', value),
    PreserveAspectRatio: ({ value }, ctx) => setDataAttr(ctx, 'preserveAspectRatio', value),
    Prop: ({ key, value }, ctx) => setClientOnlyDataProp(ctx, key, value),
    OnCustomEvent: ({ name, f: toMaybeMessage }, ctx) => updateDataOn(ctx, {
        [name]: (event) => {
            if (event instanceof CustomEvent) {
                const maybeMessage = toMaybeMessage(event);
                if (Option.isSome(maybeMessage)) {
                    ctx.dispatch(maybeMessage.value);
                }
            }
        },
    }),
    OnMount: ({ action }, ctx) => {
        const capturedContext = ctx.getCapturedContext();
        const maybeTracker = Context.getOption(capturedContext, MountTracker);
        const maybeMountRuntime = Context.getOption(capturedContext, MountRuntime);
        const resolveMountDispatch = ctx.resolveMountDispatch ?? currentMountDispatchResolverOrFallback();
        const notifyStarted = Option.isSome(maybeTracker)
            ? () => maybeTracker.value.started(action.name, action.args)
            : Function.constVoid;
        const notifyEnded = Option.isSome(maybeTracker)
            ? () => maybeTracker.value.ended(action.name, action.args)
            : Function.constVoid;
        const markerWithArgs = action.args === undefined
            ? { name: action.name }
            : { name: action.name, args: action.args };
        const boundaryLift = ctx.boundaryMappers;
        const marker = Array.isReadonlyArrayEmpty(boundaryLift)
            ? markerWithArgs
            : { ...markerWithArgs, messageMappers: boundaryLift };
        ctx.data[FOLDKIT_MOUNT_KEY] = marker;
        const existingDestroy = ctx.data.hook?.destroy;
        ctx.data.hook = {
            ...ctx.data.hook,
            insert: vnode => {
                if (vnode.elm instanceof Element) {
                    const element = vnode.elm;
                    acquireMount(element);
                }
            },
            postpatch: (_previousVNode, vnode) => {
                if (vnode.elm instanceof Element) {
                    const state = onMountStates.get(vnode.elm);
                    if (state?.owner === 'Replay' &&
                        resolveMountDispatch.owner === 'Live') {
                        releaseMount(state);
                        acquireMount(vnode.elm, state.fiber);
                    }
                }
            },
            destroy: vnode => {
                if (existingDestroy !== undefined) {
                    existingDestroy(vnode);
                }
                if (vnode.elm instanceof Element) {
                    const state = onMountStates.get(vnode.elm);
                    if (state) {
                        releaseMount(state);
                        Effect.runFork(Fiber.interrupt(state.fiber));
                        onMountStates.delete(vnode.elm);
                    }
                }
            },
        };
        function releaseMount(state) {
            state.lifecycle.isActive = false;
            if (state.lifecycle.isStarted) {
                state.lifecycle.isStarted = false;
                if (state.owner === 'Live') {
                    state.notifyEnded();
                }
            }
        }
        function acquireMount(element, previousFiber) {
            const lifecycle = {
                isActive: true,
                isStarted: true,
            };
            const mountDispatch = resolveMountDispatch.resolve();
            const viewStateChanges = Option.match(maybeMountRuntime, {
                onNone: () => liveViewStateChanges,
                onSome: mountRuntime => mountRuntime.captureViewStateChanges(),
            });
            notifyStarted();
            const runMount = Effect.suspend(() => {
                if (!lifecycle.isActive) {
                    return Effect.void;
                }
                return Stream.runForEach(action.f(element, viewStateChanges), message => Effect.sync(() => mountDispatch(message)));
            }).pipe(Effect.catchCause(cause => Effect.sync(() => {
                console.error(`[OnMount ${action.name}] unhandled failure`, cause);
            })));
            const acquire = previousFiber === undefined
                ? runMount
                : Fiber.interrupt(previousFiber).pipe(Effect.andThen(runMount));
            const fiber = Effect.runForkWith(capturedContext)(acquire);
            onMountStates.set(element, {
                fiber,
                lifecycle,
                notifyEnded,
                owner: resolveMountDispatch.owner,
            });
        }
    },
    OnUnmount: ({ message }, ctx) => {
        // NOTE: resolve the boundary wrapping chain eagerly, while the boundary
        // is still live this render. The dispatch runs during teardown, or later
        // after a failed replay patch, so the precomputed thunk does not depend
        // on what the registry holds at that time.
        const dispatchUnmount = ctx.resolveUnmount(message);
        attachOnUnmount(ctx.data, dispatchUnmount);
    },
};
const applyAttribute = (attribute, ctx) => {
    // NOTE: the mapped record type correlates each handler's attribute
    // parameter with its tag, which TypeScript cannot re-derive at this
    // widened call site.
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    const handler = attributeHandlers[attribute._tag];
    handler(attribute, ctx);
};
// NOTE: tolerate the absence of a runtime frame. Static elements
// (`h.code([h.Class('x')], ['text'])`) and prose fragments built at module
// top level (`const fragment = inlineCode('foo')` at import time) must
// construct without an active render frame. They never invoke the fallback
// dispatcher because they have no event handlers; event-bearing Html
// constructed outside a render reaches the fallback only at event-fire time,
// which surfaces a clear error rather than failing at import time. The
// fallbacks are module-level constants so element construction allocates no
// per-element closures for them.
const fallbackDispatch = () => {
    throw new Error('Foldkit: an event-bearing Html attribute fired without an ' +
        'active runtime frame. This typically means an Html element ' +
        'with event handlers (OnClick, OnInput, etc.) was constructed ' +
        'at module top level outside of a view function.');
};
const fallbackUnmountResolver = () => () => {
    throw new Error('Foldkit: an OnUnmount attribute fired without an active runtime ' +
        'frame. This typically means an Html element with OnUnmount was ' +
        'constructed at module top level outside of a view function.');
};
const currentDispatchOrFallback = () => {
    try {
        return requireDispatch();
    }
    catch {
        return fallbackDispatch;
    }
};
const currentUnmountResolverOrFallback = () => {
    try {
        return requireUnmountResolver();
    }
    catch {
        return fallbackUnmountResolver;
    }
};
const currentMountDispatchResolverOrFallback = () => {
    try {
        return requireMountDispatchResolver();
    }
    catch {
        return { owner: 'Live', resolve: () => fallbackDispatch };
    }
};
const capturedContextOrEmpty = () => {
    try {
        return requireRuntimeContext();
    }
    catch {
        return Context.empty();
    }
};
// NOTE: reasserted on `insert` as well as on `postpatch`. The props module sets
// a controlled property while the element is being created, before its children
// exist, and a `<select>`'s `value` setter has nothing to match against until
// its `<option>`s are there, so a fresh render left the select on the browser's
// own default until some later patch corrected it. The server instead marks the
// matching option, so the served page was right and the fresh one was not.
// `insert` fires once the subtree is built, which is where the two agree.
const applyControlledProps = (vnode, controlledProps) => {
    if (!vnode.elm) {
        return;
    }
    Array.forEach(controlledProps, ({ propName, value }) => {
        const isOutputValue = vnode.elm instanceof Element &&
            vnode.elm.localName === 'output' &&
            propName === 'value';
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        if (isOutputValue || vnode.elm[propName] !== value) {
            /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
            ;
            vnode.elm[propName] = value;
        }
        if (vnode.elm instanceof Element) {
            synchronizeControlledDefault(vnode.elm, propName, value);
        }
    });
};
const attachPostpatchHook = (data, postpatchProps) => {
    const existingInsert = data.hook?.insert;
    const existingPostpatch = data.hook?.postpatch;
    data.hook = {
        ...data.hook,
        insert: vnode => {
            applyControlledProps(vnode, postpatchProps);
            existingInsert?.(vnode);
        },
        postpatch: (oldVnode, vnode) => {
            applyControlledProps(vnode, postpatchProps);
            existingPostpatch?.(oldVnode, vnode);
        },
    };
};
const attachControlledContentOwnershipHook = (data) => {
    const existingPostpatch = data.hook?.postpatch;
    data.hook = {
        ...data.hook,
        postpatch: (oldVnode, vnode) => {
            existingPostpatch?.(oldVnode, vnode);
            const oldProperties = oldVnode.data?.props;
            const properties = vnode.data?.props;
            if (oldProperties !== undefined &&
                Object.hasOwn(oldProperties, 'value') &&
                (properties === undefined || !Object.hasOwn(properties, 'value')) &&
                vnode.elm instanceof Element) {
                restoreUncontrolledContent(vnode.elm, vnode);
            }
        },
    };
};
const buildVNodeData = (attributes) => {
    const data = { [vnodeDataMaskKey]: 0 };
    if (attributes.length === 0) {
        return data;
    }
    // NOTE: most attributes route through the current frame's dispatch.
    // ChildAttribute items carry a different dispatcher (captured by
    // `childAttributes` in a Submodel's own boundary), so they need their own
    // BuildContext closed over that dispatch. The handler record itself is
    // module-level and shared. The main ctx is built lazily. Static-only
    // attribute arrays (Class, Id, etc. with no event handlers) skip
    // `requireDispatch` entirely so Html can be constructed at module top
    // level. The boundary ctx map is only allocated when a ChildAttribute is
    // actually present.
    let mainCtx;
    let boundaryCtxByDispatch;
    let sharedPostpatchProps;
    const getSharedPostpatchProps = () => (sharedPostpatchProps ??= []);
    for (const item of attributes) {
        if (isChildAttribute(item)) {
            boundaryCtxByDispatch ??= new Map();
            let ctx = boundaryCtxByDispatch.get(item.dispatch);
            if (ctx === undefined ||
                (item.resolveMountDispatch !== undefined &&
                    ctx.resolveMountDispatch !== item.resolveMountDispatch)) {
                ctx = {
                    data,
                    getPostpatchProps: getSharedPostpatchProps,
                    dispatch: item.dispatch,
                    resolveUnmount: item.resolveUnmount,
                    boundaryMappers: item.boundaryMappers,
                    ...(item.resolveMountDispatch !== undefined && {
                        resolveMountDispatch: item.resolveMountDispatch,
                    }),
                    getCapturedContext: capturedContextOrEmpty,
                };
                boundaryCtxByDispatch.set(item.dispatch, ctx);
            }
            /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
            applyAttribute(item.attribute, ctx);
        }
        else {
            if (mainCtx === undefined) {
                mainCtx = {
                    data,
                    getPostpatchProps: getSharedPostpatchProps,
                    dispatch: currentDispatchOrFallback(),
                    resolveUnmount: currentUnmountResolverOrFallback(),
                    boundaryMappers: requireBoundaryMappers(),
                    getCapturedContext: capturedContextOrEmpty,
                };
            }
            /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
            applyAttribute(item, mainCtx);
        }
    }
    if (sharedPostpatchProps !== undefined &&
        Array.isReadonlyArrayNonEmpty(sharedPostpatchProps)) {
        attachPostpatchHook(data, sharedPostpatchProps);
    }
    return data;
};
// NOTE: one fresh mutable array per element in a single pass: `h.empty`
// children (null) are dropped, and snabbdom's `h` converts primitive
// children to text vnodes in place, so the caller's array must never be
// handed over directly.
const copyChildrenDroppingEmpty = (children) => {
    const next = [];
    for (let index = 0; index < children.length; index++) {
        const child = children[index];
        if (child !== null && child !== undefined) {
            next.push(child);
        }
    }
    return next;
};
// Elements whose content a controlled `value` owns. Giving one both a value and
// trusted raw HTML asks two mechanisms to own the same text.
const CONTROLLED_CONTENT_ELEMENTS = new Set([
    'output',
    'select',
    'textarea',
]);
// Elements that carry no content at all, so raw HTML written into one cannot be
// represented in served markup. Assigning the property in a browser can still
// build child nodes, which is a difference no server render can reproduce.
const VOID_CONTENT_ELEMENTS = new Set([
    'area',
    'base',
    'br',
    'col',
    'embed',
    'hr',
    'img',
    'input',
    'link',
    'meta',
    'param',
    'source',
    'track',
    'wbr',
]);
// One owner per element's content. Both `h.InnerHTML` and a client-only
// `innerHTML` property hand the element an opaque subtree. A view that also
// declares children or a controlled value gives the differ child vnodes for
// nodes the property replaces, leaving those vnodes detached and making a later
// patch unable to restore the declared children. Trusted `h.InnerHTML` also
// disagrees with the server serializer in these combinations. Rejecting at the
// builder makes the server render, a fresh client render, and hydration refuse
// the same self-contradictory view.
const assertSingleContentOwner = (tagName, data, children) => {
    const lowerTagName = tagName.toLowerCase();
    if ((lowerTagName === 'textarea' || lowerTagName === 'output') &&
        data.props?.['value'] !== undefined &&
        children.length > 0) {
        throw new Error(`[foldkit] <${lowerTagName}> was given both a controlled value and ` +
            'children. Both own the element content, so a property assignment ' +
            'replaces the child nodes the differ expects to patch. Keep one owner.');
    }
    const properties = data.props;
    if (properties === undefined || !Object.hasOwn(properties, 'innerHTML')) {
        return;
    }
    const innerHtmlOwner = hasTrustedInnerHtml(properties)
        ? 'h.InnerHTML'
        : 'a client-only innerHTML property';
    if (lowerTagName === 'textarea') {
        throw new Error(`[foldkit] <textarea> was given ${innerHtmlOwner}. Textarea content ` +
            'must use h.Value because innerHTML stops updating the live value ' +
            'after the browser marks the field dirty. Remove the innerHTML owner.');
    }
    if (children.length > 0) {
        throw new Error(`[foldkit] <${lowerTagName}> was given both ${innerHtmlOwner} and children. ` +
            'innerHTML owns the whole of an element\u2019s content, so the two ' +
            'cannot both describe it: server rendering emits the raw HTML alone ' +
            'for h.InnerHTML, while a browser property assignment replaces the ' +
            'nodes the differ expects to patch. Keep one content owner.');
    }
    if (CONTROLLED_CONTENT_ELEMENTS.has(lowerTagName) &&
        data.props?.['value'] !== undefined) {
        throw new Error(`[foldkit] <${lowerTagName}> was given both ${innerHtmlOwner} and a ` +
            'controlled value. Both own this element\u2019s content, and they ' +
            'disagree once the client reasserts the value. Keep one of them.');
    }
    if (VOID_CONTENT_ELEMENTS.has(lowerTagName)) {
        throw new Error(`[foldkit] <${lowerTagName}> cannot hold content, so ${innerHtmlOwner} ` +
            'on it ' +
            'has no representation in served HTML. A browser can still build ' +
            'child nodes from the property, which no server render reproduces. ' +
            'Remove the innerHTML value.');
    }
};
const assertSingleStyleOwner = (data) => {
    if (data.style === undefined ||
        htmlAttributeValue(data.attrs, 'style') === undefined) {
        return;
    }
    throw new Error('[foldkit] An element was given both h.Style and a raw ' +
        "h.Attribute('style', ...). They are two owners of one declaration " +
        'block, and CSS parsing can make one swallow or override the other. ' +
        'Keep all inline declarations in one of them.');
};
// The state an element would be in once it exists, read from the tag, the raw
// attributes, and the typed properties together. A builder on its own cannot
// decide any of this: `h.Value` is a string on an input and a number on a
// meter, `type="file"` refuses the value an input takes everywhere else, and a
// raw attribute means nothing until something says which property claims the
// same name.
//
// Each rule below marks a view whose server render and fresh client render
// cannot agree. Refusing it where it is written is what makes the two, plus a
// hydration of the first by the second, fail the same way rather than diverge
// quietly.
// A number both a parser and an assignment read identically: ASCII digits, one
// optional leading minus, an optional fraction, an optional exponent. Anything
// else parts the two: `0x10` is 16 to `Number` and invalid to the parser, a
// leading `+` or surrounding whitespace is accepted by one and not the other,
// and `Infinity` throws on assignment while the attribute falls back to the
// element's default.
const DECIMAL_NUMBER = /^-?[0-9]+(\.[0-9]+)?([eE][-+]?[0-9]+)?$/;
const DECIMAL_INTEGER = /^-?[0-9]+$/;
// Properties the DOM defines as numbers on these elements and as strings
// elsewhere, so the same builder means different things depending on where it
// is written.
const DOUBLE_IDL_PROPERTIES = {
    meter: new Set(['high', 'low', 'max', 'min', 'optimum', 'value']),
    progress: new Set(['max', 'value']),
};
const LONG_IDL_PROPERTIES = {
    li: new Set(['value']),
};
const assertDoubleIdlValue = (tagName, propName, value) => {
    const isRepresentable = typeof value === 'number'
        ? Number.isFinite(value)
        : typeof value === 'string' &&
            DECIMAL_NUMBER.test(value) &&
            Number.isFinite(Number(value));
    if (!isRepresentable) {
        throw new Error(`[foldkit] <${tagName}> reads ${propName} as a number, and ` +
            `${JSON.stringify(value)} is not one a browser reads the same way from ` +
            'markup and from a property assignment. Use a finite decimal number.');
    }
};
const assertLongIdlValue = (tagName, propName, value) => {
    const parsed = typeof value === 'number'
        ? value
        : typeof value === 'string' && DECIMAL_INTEGER.test(value)
            ? Number(value)
            : Number.NaN;
    if (!Number.isInteger(parsed) ||
        parsed < SIGNED_LONG_MINIMUM ||
        parsed > SIGNED_LONG_MAXIMUM) {
        throw new Error(`[foldkit] <${tagName}> reads ${propName} as an integer, and ` +
            `${JSON.stringify(value)} is not one a browser reads the same way from ` +
            'markup and from a property assignment. Use an integer from ' +
            `${String(SIGNED_LONG_MINIMUM)} to ${String(SIGNED_LONG_MAXIMUM)}.`);
    }
};
const effectiveInputType = (data) => {
    const typed = data.props?.['type'];
    if (typeof typed === 'string') {
        return typed.toLowerCase();
    }
    const raw = htmlAttributeValue(data.attrs, 'type');
    return typeof raw === 'string' ? raw.toLowerCase() : undefined;
};
const assertElementStateIsRepresentable = (tagName, data) => {
    const props = data.props;
    if (props === undefined) {
        return;
    }
    const lowerTagName = tagName.toLowerCase();
    const doubleIdl = DOUBLE_IDL_PROPERTIES[lowerTagName];
    const longIdl = LONG_IDL_PROPERTIES[lowerTagName];
    for (const propName of Object.keys(props)) {
        const value = props[propName];
        if (value === undefined || propName === 'innerHTML') {
            continue;
        }
        if (doubleIdl?.has(propName) === true) {
            assertDoubleIdlValue(lowerTagName, propName, value);
        }
        if (longIdl?.has(propName) === true) {
            assertLongIdlValue(lowerTagName, propName, value);
        }
        if (lowerTagName === 'input' && propName === 'size' && value === 0) {
            throw new Error(numericPropertyRefusal(propName, value) +
                `Use an integer from 1 to ${String(SIGNED_LONG_MAXIMUM)} on an input.`);
        }
        // A raw attribute and a typed builder that name the same attribute are two
        // owners of one piece of state, and their served form has no source
        // spelling. `h.Attribute('checked', '')` with `h.Checked(false)` serves no
        // attribute at all, so the served element has `defaultChecked` false while
        // a fresh render parses the attribute and has it true: `form.reset()`,
        // `:default`, and an attribute selector then read the two pages
        // differently. A client-only property carries no such claim, so a
        // `CustomElement.define` property never conflicts with an attribute.
        const attributeName = reflectedAttributeName(propName);
        if (attributeName !== undefined &&
            !isClientOnlyProperty(props, propName) &&
            htmlAttributeValue(data.attrs, attributeName) !== undefined) {
            throw new Error(`[foldkit] <${lowerTagName}> was given both a typed ${propName} and a ` +
                `raw h.Attribute('${attributeName}', ...). They are two owners of ` +
                'one attribute, and the state they describe together has no spelling ' +
                'in served HTML: the property decides what is served while a fresh ' +
                'render parses the attribute as the default too. Keep one of them.');
        }
    }
    if (lowerTagName === 'input' && effectiveInputType(data) === 'file') {
        const value = props['value'];
        if (typeof value === 'string' && value !== '') {
            throw new Error('[foldkit] <input type="file"> was given a value. A file input takes ' +
                'no value from markup or from the Model: the served attribute is ' +
                'ignored and assigning the property throws InvalidStateError, so the ' +
                'view crashes on a fresh render and on hydration. Drop the value.');
        }
    }
};
// NOTE: A typed property on an HTML element whose native interface does not own it
// has always been a client-side expando. For example, RadioGroup deliberately
// includes `h.Type('button')` in an attribute bundle that consumers may spread
// onto a button, div, or span. Mark the wrong-element case as client-only so
// server rendering omits it and hydration applies the same expando a fresh
// render does, without turning a pre-existing client pattern into live markup.
const markUnreflectedHtmlPropertiesClientOnly = (tagName, data) => {
    const props = data.props;
    if (props === undefined) {
        return;
    }
    for (const propName of Object.keys(props)) {
        if (reflectedAttributeName(propName) !== undefined &&
            !isHtmlPropertyRepresentable(tagName, propName)) {
            markClientOnlyProperty(props, propName);
        }
    }
};
// The same question in SVG and MathML, where the answer is decided by the
// namespace rather than by the tag. A foreign element has none of the HTML
// interface members a typed builder writes, apart from the three measured to
// reflect there. Assigning `href` on an SVG `<a>` throws, since bundled code is
// strict and `SVGAElement.href` is readonly; assigning `title` sets an expando
// no attribute ever sees. The serializer would have written an attribute for
// both. Raw `h.Attribute` is the mechanism SVG and MathML use, and it behaves
// identically on both sides.
//
// The namespace is only known once the `svg` or `math` element that introduces
// it is built, because that is when it propagates down. The walk stops where
// the namespace stops, so an HTML integration point such as `<foreignObject>`
// keeps ordinary HTML rules for its content.
const assertForeignPropertiesAreRepresentable = (node) => {
    const data = node.data;
    if (data === undefined || data.ns === undefined) {
        return;
    }
    const props = data.props;
    if (props !== undefined) {
        for (const propName of Object.keys(props)) {
            if (props[propName] === undefined ||
                propName === 'innerHTML' ||
                FOREIGN_REPRESENTABLE_PROPERTIES.has(propName) ||
                reflectedAttributeName(propName) === undefined) {
                continue;
            }
            throw new Error(`[foldkit] <${tagNameFromSelector(node.sel ?? '')}> is in the SVG or ` +
                `MathML namespace, where ${propName} is not a property the element ` +
                'has. Assigning it on the client sets a value no attribute reflects, ' +
                'or throws outright, while server rendering writes the attribute, so ' +
                `the two disagree. Write it as h.Attribute('${propName}', ...), ` +
                'which foreign content reads the same way on both sides.');
        }
    }
    for (const child of node.children ?? []) {
        if (typeof child !== 'string') {
            assertForeignPropertiesAreRepresentable(child);
        }
    }
};
const buildElement = (tagName, data, children) => {
    const copiedChildren = copyChildrenDroppingEmpty(children);
    markUnreflectedHtmlPropertiesClientOnly(tagName, data);
    assertSingleContentOwner(tagName, data, copiedChildren);
    assertSingleStyleOwner(data);
    if (data.style !== undefined) {
        assertStyleIsRepresentable(data.style);
    }
    assertElementStateIsRepresentable(tagName, data);
    if (tagName.toLowerCase() === 'select' ||
        tagName.toLowerCase() === 'textarea' ||
        tagName.toLowerCase() === 'output') {
        attachControlledContentOwnershipHook(data);
    }
    const built = h(tagName, data, copiedChildren);
    assertForeignPropertiesAreRepresentable(built);
    return built;
};
const createElement = (tagName, attributes = [], children = []) => buildElement(tagName, buildVNodeData(attributes), children);
const element = () => (tagName) => (attributes = [], children = []) => createElement(tagName, attributes, children);
export const customElement = () => (tagName) => (attributes = [], children = []) => createElement(tagName, attributes, children);
const voidElement = () => (tagName) => (attributes = []) => createElement(tagName, attributes, []);
const keyed = () => (tagName) => (key, attributes = [], children = []) => {
    const data = buildVNodeData(attributes);
    data.key = key;
    return buildElement(tagName, data, children);
};
const htmlElements = () => {
    const el = element();
    const voidEl = voidElement();
    return {
        // HTML
        a: el('a'),
        abbr: el('abbr'),
        address: el('address'),
        area: voidEl('area'),
        article: el('article'),
        aside: el('aside'),
        audio: el('audio'),
        b: el('b'),
        base: voidEl('base'),
        bdi: el('bdi'),
        bdo: el('bdo'),
        blockquote: el('blockquote'),
        body: el('body'),
        br: voidEl('br'),
        button: el('button'),
        canvas: el('canvas'),
        caption: el('caption'),
        cite: el('cite'),
        code: el('code'),
        col: voidEl('col'),
        colgroup: el('colgroup'),
        data: el('data'),
        datalist: el('datalist'),
        dd: el('dd'),
        del: el('del'),
        details: el('details'),
        dfn: el('dfn'),
        dialog: el('dialog'),
        div: el('div'),
        dl: el('dl'),
        dt: el('dt'),
        em: el('em'),
        embed: voidEl('embed'),
        fieldset: el('fieldset'),
        figcaption: el('figcaption'),
        figure: el('figure'),
        footer: el('footer'),
        form: el('form'),
        h1: el('h1'),
        h2: el('h2'),
        h3: el('h3'),
        h4: el('h4'),
        h5: el('h5'),
        h6: el('h6'),
        head: el('head'),
        header: el('header'),
        hgroup: el('hgroup'),
        hr: voidEl('hr'),
        html: el('html'),
        i: el('i'),
        iframe: el('iframe'),
        img: voidEl('img'),
        input: voidEl('input'),
        ins: el('ins'),
        kbd: el('kbd'),
        label: el('label'),
        legend: el('legend'),
        li: el('li'),
        link: voidEl('link'),
        main: el('main'),
        map: el('map'),
        mark: el('mark'),
        menu: el('menu'),
        meta: voidEl('meta'),
        meter: el('meter'),
        nav: el('nav'),
        noscript: el('noscript'),
        object: el('object'),
        ol: el('ol'),
        optgroup: el('optgroup'),
        option: el('option'),
        output: el('output'),
        p: el('p'),
        picture: el('picture'),
        portal: el('portal'),
        pre: el('pre'),
        progress: el('progress'),
        q: el('q'),
        rp: el('rp'),
        rt: el('rt'),
        ruby: el('ruby'),
        s: el('s'),
        samp: el('samp'),
        script: el('script'),
        search: el('search'),
        section: el('section'),
        select: el('select'),
        slot: el('slot'),
        small: el('small'),
        source: voidEl('source'),
        span: el('span'),
        strong: el('strong'),
        style: el('style'),
        sub: el('sub'),
        summary: el('summary'),
        sup: el('sup'),
        table: el('table'),
        tbody: el('tbody'),
        td: el('td'),
        template: el('template'),
        textarea: el('textarea'),
        tfoot: el('tfoot'),
        th: el('th'),
        thead: el('thead'),
        time: el('time'),
        title: el('title'),
        tr: el('tr'),
        track: voidEl('track'),
        u: el('u'),
        ul: el('ul'),
        var: el('var'),
        video: el('video'),
        wbr: voidEl('wbr'),
        // SVG
        svg: el('svg'),
        animate: el('animate'),
        animateMotion: el('animateMotion'),
        animateTransform: el('animateTransform'),
        circle: el('circle'),
        clipPath: el('clipPath'),
        defs: el('defs'),
        desc: el('desc'),
        ellipse: el('ellipse'),
        feBlend: el('feBlend'),
        feColorMatrix: el('feColorMatrix'),
        feComponentTransfer: el('feComponentTransfer'),
        feComposite: el('feComposite'),
        feConvolveMatrix: el('feConvolveMatrix'),
        feDiffuseLighting: el('feDiffuseLighting'),
        feDisplacementMap: el('feDisplacementMap'),
        feDistantLight: el('feDistantLight'),
        feDropShadow: el('feDropShadow'),
        feFlood: el('feFlood'),
        feFuncA: el('feFuncA'),
        feFuncB: el('feFuncB'),
        feFuncG: el('feFuncG'),
        feFuncR: el('feFuncR'),
        feGaussianBlur: el('feGaussianBlur'),
        feImage: el('feImage'),
        feMerge: el('feMerge'),
        feMergeNode: el('feMergeNode'),
        feMorphology: el('feMorphology'),
        feOffset: el('feOffset'),
        fePointLight: el('fePointLight'),
        feSpecularLighting: el('feSpecularLighting'),
        feSpotLight: el('feSpotLight'),
        feTile: el('feTile'),
        feTurbulence: el('feTurbulence'),
        filter: el('filter'),
        foreignObject: el('foreignObject'),
        g: el('g'),
        image: el('image'),
        line: el('line'),
        linearGradient: el('linearGradient'),
        marker: el('marker'),
        mask: el('mask'),
        metadata: el('metadata'),
        mpath: el('mpath'),
        path: el('path'),
        pattern: el('pattern'),
        polygon: el('polygon'),
        polyline: el('polyline'),
        radialGradient: el('radialGradient'),
        rect: el('rect'),
        set: el('set'),
        stop: el('stop'),
        switch: el('switch'),
        symbol: el('symbol'),
        text: el('text'),
        textPath: el('textPath'),
        tspan: el('tspan'),
        use: el('use'),
        view: el('view'),
        // MATH ML
        math: el('math'),
        annotation: el('annotation'),
        'annotation-xml': el('annotation-xml'),
        maction: el('maction'),
        menclose: el('menclose'),
        merror: el('merror'),
        mfenced: el('mfenced'),
        mfrac: el('mfrac'),
        mglyph: el('mglyph'),
        mi: el('mi'),
        mlabeledtr: el('mlabeledtr'),
        mlongdiv: el('mlongdiv'),
        mmultiscripts: el('mmultiscripts'),
        mn: el('mn'),
        mo: el('mo'),
        mover: el('mover'),
        mpadded: el('mpadded'),
        mphantom: el('mphantom'),
        mprescripts: el('mprescripts'),
        mroot: el('mroot'),
        mrow: el('mrow'),
        ms: el('ms'),
        mscarries: el('mscarries'),
        mscarry: el('mscarry'),
        msgroup: el('msgroup'),
        msline: el('msline'),
        mspace: el('mspace'),
        msqrt: el('msqrt'),
        msrow: el('msrow'),
        mstack: el('mstack'),
        mstyle: el('mstyle'),
        msub: el('msub'),
        msubsup: el('msubsup'),
        msup: el('msup'),
        mtable: el('mtable'),
        mtd: el('mtd'),
        mtext: el('mtext'),
        mtr: el('mtr'),
        munder: el('munder'),
        munderover: el('munderover'),
        semantics: el('semantics'),
    };
};
const htmlAttributes = () => ({
    Key: (value) => Key({ value }),
    Class: (value) => Class({ value }),
    Id: (value) => Id({ value }),
    Title: (value) => Title({ value }),
    Lang: (value) => Lang({ value }),
    Dir: (value) => Dir({ value }),
    Tabindex: (value) => Tabindex({ value }),
    Hidden: (value) => Hidden({ value }),
    Contenteditable: (value) => Contenteditable({ value }),
    Draggable: (value) => Draggable({ value }),
    Accesskey: (value) => Accesskey({ value }),
    Translate: (value) => Translate({ value }),
    Inert: (value) => Inert({ value }),
    Popover: (value) => Popover({ value }),
    Popovertarget: (value) => Popovertarget({ value }),
    Popovertargetaction: (value) => Popovertargetaction({ value }),
    OnClick: (message, options) => options === undefined
        ? OnClick({ message })
        : OnClick({ message, options }),
    OnDoubleClick: (message) => OnDoubleClick({ message }),
    OnMouseDown: (message) => OnMouseDown({ message }),
    OnMouseUp: (message) => OnMouseUp({ message }),
    OnMouseEnter: (message) => OnMouseEnter({ message }),
    OnMouseLeave: (message) => OnMouseLeave({ message }),
    OnMouseOver: (message) => OnMouseOver({ message }),
    OnMouseOut: (message) => OnMouseOut({ message }),
    OnMouseMove: (message) => OnMouseMove({ message }),
    OnPointerMove: (toMaybeMessage) => OnPointerMove({ f: toMaybeMessage }),
    OnPointerLeave: (toMaybeMessage) => OnPointerLeave({ f: toMaybeMessage }),
    OnPointerDown: (toMaybeMessage) => OnPointerDown({ f: toMaybeMessage }),
    OnPointerUp: (toMaybeMessage) => OnPointerUp({ f: toMaybeMessage }),
    OnKeyDown: (toMessage) => OnKeyDown({ f: toMessage }),
    OnKeyDownPreventDefault: (toMaybeMessage) => OnKeyDownPreventDefault({ f: toMaybeMessage }),
    /**
     * Like `OnKeyDown`, but dispatches only when the keydown targets this
     * element itself rather than bubbling from a descendant.
     *
     * Use this on a composite widget that owns keyboard input for its host but
     * contains interactive children whose keydowns should remain independent.
     *
     * @example
     * ```typescript
     * h.OnKeyDownSelf((key, modifiers) => Message.PressedHostKey({ key }))
     * ```
     */
    OnKeyDownSelf: (toMessage) => OnKeyDownSelf({ f: toMessage }),
    /**
     * Like `OnKeyDownPreventDefault`, but handles only keydowns that target this
     * element itself rather than bubbling from a descendant. Returning `Some`
     * prevents the browser's default action and dispatches the Message;
     * returning `None` leaves the key to the browser.
     *
     * @example
     * ```typescript
     * h.OnKeyDownSelfPreventDefault(key =>
     *   key === 'Enter'
     *     ? Option.some(Message.SubmittedEditor())
     *     : Option.none(),
     * )
     * ```
     */
    OnKeyDownSelfPreventDefault: (toMaybeMessage) => OnKeyDownSelfPreventDefault({ f: toMaybeMessage }),
    /**
     * Keydown handler that, for a handled key, synchronously focuses the element
     * matching `focusSelector` and dispatches `message`, both inside the
     * originating event handler. Returns `Option.none()` for keys it does not
     * handle, leaving default behavior intact; a `Some` result also
     * `preventDefault`s.
     *
     * Use this for roving-tabindex widgets (radio groups, toolbars) where an
     * arrow key must move DOM focus to the newly-active option. Because the focus
     * runs inside the component's own handler, the parent never sees a focus
     * command: the value flows out as a plain Message and the DOM mechanics stay
     * in the view.
     *
     * @example
     * ```typescript
     * h.OnKeyDownFocus(key =>
     *   key === 'ArrowDown'
     *     ? Option.some({ focusSelector: '#option-2', message: Selected('b') })
     *     : Option.none(),
     * )
     * ```
     */
    OnKeyDownFocus: (toMaybeFocusAndMessage) => OnKeyDownFocus({ f: toMaybeFocusAndMessage }),
    OnKeyUp: (toMessage) => OnKeyUp({ f: toMessage }),
    OnKeyUpPreventDefault: (toMaybeMessage) => OnKeyUpPreventDefault({ f: toMaybeMessage }),
    OnKeyPress: (toMessage) => OnKeyPress({ f: toMessage }),
    OnFocus: (message) => OnFocus({ message }),
    OnBlur: (message) => OnBlur({ message }),
    OnFocusEnter: (message) => OnFocusEnter({ message }),
    OnFocusLeave: (message) => OnFocusLeave({ message }),
    /**
     * Dispatches the target's textual value on every `input` event. Form
     * controls report their `value`; a `Contenteditable` host reports its
     * rendered text.
     */
    OnInput: (toMessage) => OnInput({ f: toMessage }),
    /**
     * Dispatches the target's textual value on every `change` event, using the
     * same form-control and `Contenteditable` value semantics as `OnInput`.
     */
    OnChange: (toMessage) => OnChange({ f: toMessage }),
    /**
     * Observes `beforeinput` events. The translator receives the edit's
     * `inputType` and its `data` as an `Option`; edits such as deletion usually
     * carry no text and therefore provide `None`.
     */
    OnBeforeInput: (toMessage) => OnBeforeInput({ f: toMessage }),
    /**
     * Handles cancelable `beforeinput` events before the browser mutates the
     * DOM. Returning `Some` prevents the native edit and dispatches the Message;
     * returning `None` lets the edit proceed.
     *
     * A non-cancelable edit, including some IME composition input, proceeds
     * without dispatching. Use `OnInput` to reconcile the resulting content.
     *
     * @example
     * ```typescript
     * h.OnBeforeInputPreventDefault((inputType, data) =>
     *   inputType === 'insertText'
     *     ? Option.map(data, value => Message.InsertedText({ value }))
     *     : Option.none(),
     * )
     * ```
     */
    OnBeforeInputPreventDefault: (toMaybeMessage) => OnBeforeInputPreventDefault({ f: toMaybeMessage }),
    OnFileChange: (toMessage) => OnFileChange({ f: toMessage }),
    OnSubmit: (message) => OnSubmit({ message }),
    OnReset: (message) => OnReset({ message }),
    OnScroll: (toMessage) => OnScroll({ f: toMessage }),
    OnWheel: (message) => OnWheel({ message }),
    OnCopy: (message) => OnCopy({ message }),
    OnCut: (message) => OnCut({ message }),
    OnPaste: (message) => OnPaste({ message }),
    /**
     * Paste handler with synchronous clipboard access. The function receives
     * the clipboard's `text/plain` payload. Returning `Some` calls
     * `preventDefault`, suppressing the browser's default insertion, and
     * dispatches the Message. Returning `None` leaves the paste to the
     * browser.
     *
     * Like `OnKeyDownPreventDefault`, the side effect lives inside the
     * framework's event handler. The clipboard is only readable and
     * `preventDefault` only works synchronously inside the originating paste
     * event; a Command resolves a frame too late.
     *
     * @example
     * ```typescript
     * h.OnPastePreventDefault(text => Option.some(PastedText({ text })))
     * ```
     */
    OnPastePreventDefault: (toMaybeMessage) => OnPastePreventDefault({ f: toMaybeMessage }),
    /**
     * Copy handler that synchronously writes `text` to the clipboard as
     * `text/plain` and calls `preventDefault`, replacing the browser's default
     * copy payload. Derive `text` from the Model at view time, for example a
     * markdown serialization of the current selection. The clipboard is only
     * writable synchronously inside the originating copy event, so the write
     * runs in the framework's event handler rather than a Command.
     *
     * @example
     * ```typescript
     * h.OnCopyText(serializeSelectionToMarkdown(model))
     * ```
     */
    OnCopyText: (text) => OnCopyText({ text }),
    /**
     * Cut handler that synchronously writes `text` to the clipboard as
     * `text/plain`, calls `preventDefault`, and dispatches `message` so update
     * can remove the cut content from the Model. The clipboard is only
     * writable synchronously inside the originating cut event, so the write
     * runs in the framework's event handler rather than a Command.
     *
     * @example
     * ```typescript
     * h.OnCutText(serializeSelectionToMarkdown(model), CutSelection())
     * ```
     */
    OnCutText: (text, message) => OnCutText({ text, message }),
    OnCancel: (message) => OnCancel({ message }),
    /**
     * Cancel handler that always calls `preventDefault`. A native cancel event
     * does not dispatch a Message. When the event is a `CustomEvent`, the
     * optional `customEventMessage` is dispatched instead.
     *
     * Use this when native cancellation and an application-owned cancel signal
     * share an event name but need different behavior. Without a Message, the
     * attribute only suppresses the native default action.
     *
     * @example
     * ```typescript
     * h.OnCancelPreventDefault(Message.RequestedClose())
     * ```
     */
    OnCancelPreventDefault: (customEventMessage) => OnCancelPreventDefault({
        maybeCustomEventMessage: Option.fromNullishOr(customEventMessage),
    }),
    OnToggle: (toMessage) => OnToggle({ f: toMessage }),
    OnContextMenu: (message) => OnContextMenu({ message }),
    OnDragStart: (message) => OnDragStart({ message }),
    OnDrag: (message) => OnDrag({ message }),
    OnDragEnd: (message) => OnDragEnd({ message }),
    OnDragEnter: (message) => OnDragEnter({ message }),
    OnDragLeave: (message) => OnDragLeave({ message }),
    OnDragOver: (message) => OnDragOver({ message }),
    AllowDrop: () => AllowDrop(),
    OnDrop: (message) => OnDrop({ message }),
    OnDropFiles: (toMessage) => OnDropFiles({ f: toMessage }),
    OnTouchStart: (message) => OnTouchStart({ message }),
    OnTouchEnd: (message) => OnTouchEnd({ message }),
    OnTouchMove: (message) => OnTouchMove({ message }),
    OnTouchCancel: (message) => OnTouchCancel({ message }),
    OnAnimationStart: (message) => OnAnimationStart({ message }),
    OnAnimationEnd: (message) => OnAnimationEnd({ message }),
    OnAnimationIteration: (message) => OnAnimationIteration({ message }),
    OnTransitionEnd: (message) => OnTransitionEnd({ message }),
    OnLoad: (message) => OnLoad({ message }),
    OnError: (message) => OnError({ message }),
    OnPlay: (message) => OnPlay({ message }),
    OnPause: (message) => OnPause({ message }),
    OnEnded: (message) => OnEnded({ message }),
    OnTimeUpdate: (message) => OnTimeUpdate({ message }),
    OnVolumeChange: (message) => OnVolumeChange({ message }),
    OnSelect: (message) => OnSelect({ message }),
    Value: (value) => Value({ value }),
    Checked: (value) => Checked({ value }),
    Selected: (value) => Selected({ value }),
    Open: (value) => Open({ value }),
    Placeholder: (value) => Placeholder({ value }),
    Name: (value) => Name({ value }),
    Disabled: (value) => Disabled({ value }),
    Readonly: (value) => Readonly({ value }),
    Required: (value) => Required({ value }),
    Autofocus: (value) => Autofocus({ value }),
    Spellcheck: (value) => Spellcheck({ value }),
    Autocorrect: (value) => Autocorrect({ value }),
    Autocapitalize: (value) => Autocapitalize({ value }),
    InputMode: (value) => InputMode({ value }),
    EnterKeyHint: (value) => EnterKeyHint({ value }),
    Multiple: (value) => Multiple({ value }),
    Type: (value) => Type({ value }),
    Accept: (value) => Accept({ value }),
    Autocomplete: (value) => Autocomplete({ value }),
    Pattern: (value) => Pattern({ value }),
    Maxlength: (value) => Maxlength({ value }),
    Minlength: (value) => Minlength({ value }),
    Size: (value) => Size({ value }),
    Cols: (value) => Cols({ value }),
    Rows: (value) => Rows({ value }),
    Max: (value) => Max({ value }),
    Min: (value) => Min({ value }),
    Step: (value) => Step({ value }),
    For: (value) => For({ value }),
    Href: (value) => Href({ value }),
    Src: (value) => Src({ value }),
    Alt: (value) => Alt({ value }),
    Target: (value) => Target({ value }),
    Rel: (value) => Rel({ value }),
    Download: (value) => Download({ value }),
    Action: (value) => Action({ value }),
    Method: (value) => Method({ value }),
    Enctype: (value) => Enctype({ value }),
    Novalidate: (value) => Novalidate({ value }),
    Formaction: (value) => Formaction({ value }),
    Formmethod: (value) => Formmethod({ value }),
    Formnovalidate: (value) => Formnovalidate({ value }),
    Formtarget: (value) => Formtarget({ value }),
    Formenctype: (value) => Formenctype({ value }),
    Colspan: (value) => Colspan({ value }),
    Rowspan: (value) => Rowspan({ value }),
    Scope: (value) => Scope({ value }),
    Headers: (value) => Headers({ value }),
    Span: (value) => Span({ value }),
    Start: (value) => Start({ value }),
    Reversed: (value) => Reversed({ value }),
    CiteAttr: (value) => CiteAttr({ value }),
    Datetime: (value) => Datetime({ value }),
    Wrap: (value) => Wrap({ value }),
    List: (value) => List({ value }),
    FormAttr: (value) => FormAttr({ value }),
    LabelAttr: (value) => LabelAttr({ value }),
    ContentAttr: (value) => ContentAttr({ value }),
    Charset: (value) => Charset({ value }),
    HttpEquiv: (value) => HttpEquiv({ value }),
    Srcset: (value) => Srcset({ value }),
    Sizes: (value) => Sizes({ value }),
    Loading: (value) => Loading({ value }),
    Decoding: (value) => Decoding({ value }),
    Fetchpriority: (value) => Fetchpriority({ value }),
    Crossorigin: (value) => Crossorigin({ value }),
    Referrerpolicy: (value) => Referrerpolicy({ value }),
    Integrity: (value) => Integrity({ value }),
    Hreflang: (value) => Hreflang({ value }),
    Ping: (value) => Ping({ value }),
    Sandbox: (value) => Sandbox({ value }),
    Allow: (value) => Allow({ value }),
    Srcdoc: (value) => Srcdoc({ value }),
    Autoplay: (value) => Autoplay({ value }),
    Controls: (value) => Controls({ value }),
    Loop: (value) => Loop({ value }),
    Muted: (value) => Muted({ value }),
    Poster: (value) => Poster({ value }),
    Preload: (value) => Preload({ value }),
    Playsinline: (value) => Playsinline({ value }),
    High: (value) => High({ value }),
    Low: (value) => Low({ value }),
    Optimum: (value) => Optimum({ value }),
    Usemap: (value) => Usemap({ value }),
    Ismap: (value) => Ismap({ value }),
    Role: (value) => Role({ value }),
    AriaLabel: (value) => AriaLabel({ value }),
    AriaLabelledBy: (value) => AriaLabelledBy({ value }),
    AriaDescribedBy: (value) => AriaDescribedBy({ value }),
    AriaHidden: (value) => AriaHidden({ value }),
    AriaExpanded: (value) => AriaExpanded({ value }),
    AriaSelected: (value) => AriaSelected({ value }),
    AriaChecked: (value) => AriaChecked({ value }),
    AriaDisabled: (value) => AriaDisabled({ value }),
    AriaRequired: (value) => AriaRequired({ value }),
    AriaInvalid: (value) => AriaInvalid({ value }),
    AriaLive: (value) => AriaLive({ value }),
    AriaControls: (value) => AriaControls({ value }),
    AriaCurrent: (value) => AriaCurrent({ value }),
    AriaOrientation: (value) => AriaOrientation({ value }),
    AriaPressed: (value) => AriaPressed({ value }),
    AriaHasPopup: (value) => AriaHasPopup({ value }),
    AriaActiveDescendant: (value) => AriaActiveDescendant({ value }),
    AriaSort: (value) => AriaSort({ value }),
    AriaMultiSelectable: (value) => AriaMultiSelectable({ value }),
    AriaModal: (value) => AriaModal({ value }),
    AriaBusy: (value) => AriaBusy({ value }),
    AriaErrorMessage: (value) => AriaErrorMessage({ value }),
    AriaRoleDescription: (value) => AriaRoleDescription({ value }),
    AriaAtomic: (value) => AriaAtomic({ value }),
    AriaAutocomplete: (value) => AriaAutocomplete({ value }),
    AriaColcount: (value) => AriaColcount({ value }),
    AriaColindex: (value) => AriaColindex({ value }),
    AriaColspan: (value) => AriaColspan({ value }),
    AriaDescription: (value) => AriaDescription({ value }),
    AriaDetails: (value) => AriaDetails({ value }),
    AriaFlowto: (value) => AriaFlowto({ value }),
    AriaKeyshortcuts: (value) => AriaKeyshortcuts({ value }),
    AriaLevel: (value) => AriaLevel({ value }),
    AriaOwns: (value) => AriaOwns({ value }),
    AriaPlaceholder: (value) => AriaPlaceholder({ value }),
    AriaPosinset: (value) => AriaPosinset({ value }),
    AriaReadonly: (value) => AriaReadonly({ value }),
    AriaRelevant: (value) => AriaRelevant({ value }),
    AriaRowcount: (value) => AriaRowcount({ value }),
    AriaRowindex: (value) => AriaRowindex({ value }),
    AriaRowspan: (value) => AriaRowspan({ value }),
    AriaSetsize: (value) => AriaSetsize({ value }),
    AriaValuemax: (value) => AriaValuemax({ value }),
    AriaValuemin: (value) => AriaValuemin({ value }),
    AriaValuenow: (value) => AriaValuenow({ value }),
    AriaValuetext: (value) => AriaValuetext({ value }),
    Attribute: (key, value) => Attribute({ key, value }),
    DataAttribute: (key, value) => DataAttribute({ key, value }),
    Style: (value) => Style({ value }),
    InnerHTML: (value) => InnerHTML({ value }),
    ViewBox: (value) => ViewBox({ value }),
    Xmlns: (value) => Xmlns({ value }),
    Fill: (value) => Fill({ value }),
    FillRule: (value) => FillRule({ value }),
    ClipRule: (value) => ClipRule({ value }),
    Stroke: (value) => Stroke({ value }),
    StrokeWidth: (value) => StrokeWidth({ value }),
    StrokeLinecap: (value) => StrokeLinecap({ value }),
    StrokeLinejoin: (value) => StrokeLinejoin({ value }),
    D: (value) => D({ value }),
    Cx: (value) => Cx({ value }),
    Cy: (value) => Cy({ value }),
    R: (value) => R({ value }),
    X: (value) => X({ value }),
    Y: (value) => Y({ value }),
    Width: (value) => Width({ value }),
    Height: (value) => Height({ value }),
    X1: (value) => X1({ value }),
    Y1: (value) => Y1({ value }),
    X2: (value) => X2({ value }),
    Y2: (value) => Y2({ value }),
    Points: (value) => Points({ value }),
    Transform: (value) => Transform({ value }),
    Opacity: (value) => Opacity({ value }),
    StrokeDasharray: (value) => StrokeDasharray({ value }),
    StrokeDashoffset: (value) => StrokeDashoffset({ value }),
    Dx: (value) => Dx({ value }),
    Dy: (value) => Dy({ value }),
    Rotate: (value) => Rotate({ value }),
    TextAnchor: (value) => TextAnchor({ value }),
    DominantBaseline: (value) => DominantBaseline({ value }),
    AlignmentBaseline: (value) => AlignmentBaseline({ value }),
    BaselineShift: (value) => BaselineShift({ value }),
    TextLength: (value) => TextLength({ value }),
    LengthAdjust: (value) => LengthAdjust({ value }),
    FontFamily: (value) => FontFamily({ value }),
    FontSize: (value) => FontSize({ value }),
    FontWeight: (value) => FontWeight({ value }),
    FontStyle: (value) => FontStyle({ value }),
    LetterSpacing: (value) => LetterSpacing({ value }),
    WordSpacing: (value) => WordSpacing({ value }),
    TextDecoration: (value) => TextDecoration({ value }),
    WritingMode: (value) => WritingMode({ value }),
    Rx: (value) => Rx({ value }),
    Ry: (value) => Ry({ value }),
    PathLength: (value) => PathLength({ value }),
    FillOpacity: (value) => FillOpacity({ value }),
    StrokeOpacity: (value) => StrokeOpacity({ value }),
    StrokeMiterlimit: (value) => StrokeMiterlimit({ value }),
    PaintOrder: (value) => PaintOrder({ value }),
    VectorEffect: (value) => VectorEffect({ value }),
    Color: (value) => Color({ value }),
    Visibility: (value) => Visibility({ value }),
    Display: (value) => Display({ value }),
    Overflow: (value) => Overflow({ value }),
    PointerEvents: (value) => PointerEvents({ value }),
    Cursor: (value) => Cursor({ value }),
    ShapeRendering: (value) => ShapeRendering({ value }),
    TextRendering: (value) => TextRendering({ value }),
    ImageRendering: (value) => ImageRendering({ value }),
    ClipPath: (value) => ClipPath({ value }),
    Mask: (value) => Mask({ value }),
    Filter: (value) => Filter({ value }),
    ClipPathUnits: (value) => ClipPathUnits({ value }),
    MaskUnits: (value) => MaskUnits({ value }),
    MaskContentUnits: (value) => MaskContentUnits({ value }),
    FilterUnits: (value) => FilterUnits({ value }),
    PrimitiveUnits: (value) => PrimitiveUnits({ value }),
    Offset: (value) => Offset({ value }),
    StopColor: (value) => StopColor({ value }),
    StopOpacity: (value) => StopOpacity({ value }),
    GradientUnits: (value) => GradientUnits({ value }),
    GradientTransform: (value) => GradientTransform({ value }),
    SpreadMethod: (value) => SpreadMethod({ value }),
    Fx: (value) => Fx({ value }),
    Fy: (value) => Fy({ value }),
    Fr: (value) => Fr({ value }),
    PatternUnits: (value) => PatternUnits({ value }),
    PatternContentUnits: (value) => PatternContentUnits({ value }),
    PatternTransform: (value) => PatternTransform({ value }),
    MarkerStart: (value) => MarkerStart({ value }),
    MarkerMid: (value) => MarkerMid({ value }),
    MarkerEnd: (value) => MarkerEnd({ value }),
    MarkerWidth: (value) => MarkerWidth({ value }),
    MarkerHeight: (value) => MarkerHeight({ value }),
    MarkerUnits: (value) => MarkerUnits({ value }),
    RefX: (value) => RefX({ value }),
    RefY: (value) => RefY({ value }),
    Orient: (value) => Orient({ value }),
    PreserveAspectRatio: (value) => PreserveAspectRatio({ value }),
    OnMount: (action) => OnMount({ action }),
    /**
     * Dispatches `message` when this element is removed from the DOM by a
     * structural patch (a key change, a parent re-render that drops it, route
     * navigation away from the subtree it lives in). The Message is the fact
     * "this element unmounted"; `update` decides what it means.
     *
     * Use this for framework-level hygiene that must run as a backstop when an
     * element disappears without a purposeful teardown Message flowing through
     * `update` first. A dialog whose `<dialog>` lives in a route-keyed subtree
     * is the motivating case: navigating away unmounts it without a close, so
     * the close Command that would release the scroll lock and focus trap never
     * runs. An `OnUnmount` Message lets `update` release those resources.
     *
     * Works across Submodel boundaries. The wrapping chain is resolved eagerly
     * at render time into a dispatch that still reaches the parent, even when
     * it runs after the Submodel's teardown has deregistered its boundary wrap.
     *
     * Replay-safe. The runtime suppresses the dispatch during a DevTools
     * time-travel render, so scrubbing through history never re-runs the
     * cleanup. Make the resulting `update` handler idempotent: the element
     * can unmount after a normal close already released its resources, or while
     * a leave animation is mid-flight.
     *
     * This is a backstop, not the primary teardown path. When the cause is a
     * Message the user dispatched (clicking a close button, pressing Escape),
     * handle it directly in `update` and return the teardown Command. Reach for
     * `OnUnmount` only for the unmount-without-a-Message case.
     *
     * @example Release a dialog's scroll lock and focus trap on structural unmount
     * ```ts
     * h.dialog([h.OnUnmount(UnmountedWhileOpen())], [...])
     * ```
     */
    OnUnmount: (message) => OnUnmount({ message }),
});
const buildHtmlFactory = () => ({
    ...htmlElements(),
    ...htmlAttributes(),
    empty: null,
    keyed: keyed(),
    submodel: (config) => submodel(config, cachedHtmlBuilder),
});
// NOTE: the Message type parameter is erased at runtime and the element and
// attribute constructors carry no per-program state (dispatch is read from
// the runtime singleton frame at call time), so one process-wide builder
// object serves every frame. Handing out the singleton under a frame's
// Message type changes the static type and nothing else, so the same object
// reaches every view. That keeps the builder referentially stable across
// renders, which `createLazy`'s `===` args comparison relies on when `h` is
// passed through a memoized helper's args array.
const cachedHtmlBuilder = 
/* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
buildHtmlFactory();
/** @internal Returns the process-wide builder singleton retyped to a frame's
 *  Message. Only the runtime, the Scene test harness, and the framework's own
 *  tests call this, each immediately before invoking a view under the frame
 *  that Message belongs to. `h.submodel` does not: it receives the singleton
 *  as a parameter, which is what keeps `index.ts` and `submodel.ts` free of a
 *  runtime import cycle. Application code receives builders exclusively as
 *  view parameters. */
export const __htmlBuilder = () => 
/* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
cachedHtmlBuilder;
/**
 * Builder whose Message universe is empty. Its Message type is `never`, so
 * every event-handler constructor is uncallable and nothing built with it can
 * dispatch a Message. Elements, attributes, and keying behave exactly as they
 * do on any other builder, and the markup itself is free to vary with runtime
 * data. Inert describes what the result can do, not how it is computed.
 *
 * Inert to Foldkit's dispatch, not to the browser. A raw DOM attribute still
 * does whatever the browser makes of it, which is exactly how the default
 * crash view gets a working reload button:
 * `h.Attribute('onclick', 'location.reload()')`. What `never` rules out is a
 * Message reaching `update`, not every possible behavior.
 *
 * Use it where no builder is in scope, which in practice means module scope
 * and the frameless renders the framework performs itself:
 *
 * ```ts
 * import { inertHtml as ih } from 'foldkit/html'
 *
 * const PagefindBody = ih.DataAttribute('pagefind-body', '')
 * ```
 *
 * Attributes it produces are `Attribute<never>`, so they flow into any
 * Message universe by covariance. That makes it the right builder for
 * library code emitting handler-free attribute bundles for arbitrary apps.
 *
 * Inside a view, use the view's own `h` parameter. A view already holds a
 * builder, and reaching past it for this one is the habit that made a
 * caller-chosen Message type possible in the first place.
 */
export const inertHtml = __htmlBuilder();
