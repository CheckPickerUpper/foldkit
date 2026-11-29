import { Effect, Option, Queue, Stream } from 'effect';
const resolveTarget = (target) => (typeof target === 'function' ? target() : target);
const listen = (config) => Stream.callback(queue => Effect.acquireRelease(Effect.sync(() => {
    const target = resolveTarget(config.target);
    const handleEvent = (event) => {
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        const maybeOutput = config.filterMapEvent(event);
        if (Option.isSome(maybeOutput)) {
            Queue.offerUnsafe(queue, maybeOutput.value);
        }
    };
    target.addEventListener(config.type, handleEvent, config.options);
    return { target, handleEvent };
}), ({ target, handleEvent }) => Effect.sync(() => {
    target.removeEventListener(config.type, handleEvent, config.options);
})).pipe(Effect.flatMap(() => Effect.never)));
/**
 * Build a Stream that emits a value for the dispatches of a DOM event the
 * mapper chooses to keep, registering the listener when the Stream's scope
 * opens and removing it when the scope closes.
 *
 * This is the filtered variant of `streamFromEvent`. Its `filterMapEvent` returns
 * `Option.some(value)` to emit and `Option.none()` to ignore the event, so a
 * single listener can react to some dispatches while passing on the rest. A
 * mapper that never emits produces a `Stream<never>`.
 *
 * Reach for this over a downstream `Stream.filterMap` whenever the decision to
 * keep an event is paired with `event.preventDefault()`. The mapper runs
 * synchronously inside the browser's event dispatch, so `preventDefault()`
 * takes effect, while a downstream filter would run on a later turn after the
 * default action has already happened. The exception is a passive listener,
 * which ignores `preventDefault()`. Some browsers default wheel and touch
 * listeners on global targets to passive. Pass
 * `options: { passive: false }` explicitly when cancelling those events, or
 * reach for `streamFromEventFilterMapPreventDefault`, which does so for you.
 *
 * The target, the event name, and the event the mapper receives are one fact:
 * `type` is constrained to the names the target declares, and the mapper's
 * parameter is what those two resolve to, so annotating it narrows nothing and
 * cannot contradict the name. A target that is neither annotated nor one
 * lib.dom declares a map for accepts any name and reports `Event`; annotate it
 * with {@link TypedEventTarget} to resolve its own events.
 *
 * The listener lifecycle uses `Effect.acquireRelease`. The `addEventListener`
 * call happens inside the acquire Effect, and the matching
 * `removeEventListener` is registered only after acquire completes, so the
 * listener never leaks on interruption.
 *
 * This is a Stream, not a Subscription entry. Wrap it with
 * `Subscription.persistentEntry` for a listener with no local Model dependencies,
 * or plug it into a `Subscription.make` entry's
 * `dependenciesToStream` (typically behind `Stream.when`) to gate it on a
 * Model condition. The mapper's output type is inferred (even a raw Event is
 * accepted here); `Subscription.make` checks the final Stream against the
 * application's Message type.
 *
 * @example
 * ```typescript
 * const subscriptions = Subscription.make<Model, Message>()(entry => ({
 *   escapeKey: entry(
 *     { isListening: Schema.Boolean },
 *     {
 *       modelToDependencies: model => ({ isListening: model.isListening }),
 *       dependenciesToStream: ({ isListening }) =>
 *         Stream.when(
 *           Dom.streamFromEventFilterMap({
 *             target: window,
 *             type: 'keydown',
 *             filterMapEvent: event =>
 *               event.key === 'Escape'
 *                 ? Option.some(Message.PressedEscape())
 *                 : Option.none(),
 *           }),
 *           Effect.sync(() => isListening),
 *         ),
 *     },
 *   ),
 * }))
 * ```
 */
export const streamFromEventFilterMap = (config) => listen(config);
/**
 * Build a Stream that emits a value for every dispatch of a DOM event,
 * registering the listener when the Stream's scope opens and removing it when
 * the scope closes.
 *
 * The target, the event name, and the event the mapper receives are one fact:
 * `type` is constrained to the names the target declares, and the mapper's
 * parameter is what those two resolve to, so annotating it narrows nothing and
 * cannot contradict the name. A target that is neither annotated nor one
 * lib.dom declares a map for accepts any name and reports `Event`; annotate it
 * with {@link TypedEventTarget} to resolve its own events.
 *
 * The listener lifecycle uses `Effect.acquireRelease`. The `addEventListener`
 * call happens inside the acquire Effect, and the matching
 * `removeEventListener` is registered only after acquire completes, so the
 * listener never leaks on interruption.
 *
 * This is a Stream, not a Subscription entry. Wrap it with
 * `Subscription.persistentEntry` for a listener with no local Model dependencies,
 * or plug it into a `Subscription.make` entry's
 * `dependenciesToStream` (typically behind `Stream.when`) to gate it on a
 * Model condition. The mapper's output type is inferred (even a raw Event is
 * accepted here); `Subscription.make` checks the final Stream against the
 * application's Message type.
 *
 * For a listener that reacts to only some events, reach for
 * `streamFromEventFilterMap`, whose mapper returns `Option<Output>`. For a
 * listener that also cancels the default action of the events it handles,
 * reach for `streamFromEventFilterMapPreventDefault`.
 *
 * @example
 * ```typescript
 * const subscriptions = Subscription.make<Model, Message>()(entry => ({
 *   shortcut: entry(
 *     { isListening: Schema.Boolean },
 *     {
 *       modelToDependencies: model => ({ isListening: model.isListening }),
 *       dependenciesToStream: ({ isListening }) =>
 *         Stream.when(
 *           Dom.streamFromEvent({
 *             target: window,
 *             type: 'keydown',
 *             mapEvent: event => Message.PressedKey({ key: event.key }),
 *           }),
 *           Effect.sync(() => isListening),
 *         ),
 *     },
 *   ),
 * }))
 * ```
 */
export const streamFromEvent = (config) => listen({
    ...config,
    filterMapEvent: event => Option.some(config.mapEvent(event)),
});
/**
 * Build a Stream that emits a value for the dispatches of a DOM event the
 * mapper marks handled, calling `event.preventDefault()` on each of them,
 * registering the listener when the Stream's scope opens and removing it when
 * the scope closes.
 *
 * This is the cancelling variant of `streamFromEventFilterMap`, mirroring
 * `h.OnKeyDownPreventDefault` from `foldkit/html`. Its `filterMapEvent` returns
 * `Option.some(value)` to mark a dispatch handled. The helper evaluates the
 * mapper, calls `event.preventDefault()`, and queues the value before the
 * native listener returns. `Option.none()` leaves the default behavior intact.
 * The mapper never calls `preventDefault()` itself.
 *
 * Because cancelling is the point, the listener registers with
 * `passive: false` when the config does not say otherwise. This keeps wheel
 * and touch events cancelable when a browser would otherwise make listeners
 * on a global target passive. The config rejects `passive: true`; the runtime
 * guard also throws for unchecked JavaScript inputs.
 *
 * The target, event name, and mapper parameter are one fact: `type` is
 * constrained to the names the target declares, and the mapper receives the
 * event those two resolve to. A target with no declared event map accepts any
 * name and reports `Event`; annotate it with {@link TypedEventTarget} to
 * resolve its own events.
 *
 * The listener lifecycle uses `Effect.acquireRelease`. The `addEventListener`
 * call happens inside the acquire Effect, and the matching
 * `removeEventListener` is registered only after acquire completes, so the
 * listener never leaks on interruption.
 *
 * This is a Stream, not a Subscription entry. Wrap it with
 * `Subscription.persistentEntry` for a listener with no local Model dependencies,
 * or plug it into a `Subscription.make` entry's
 * `dependenciesToStream` (typically behind `Stream.when`) to gate it on a
 * Model condition. The mapper's output type is inferred (even a raw Event is
 * accepted here); `Subscription.make` checks the final Stream against the
 * application's Message type.
 *
 * @example
 * ```typescript
 * const subscriptions = Subscription.make<Model, Message>()(entry => ({
 *   wheelLock: entry(
 *     { isModalOpen: Schema.Boolean },
 *     {
 *       modelToDependencies: model => ({ isModalOpen: model.isModalOpen }),
 *       dependenciesToStream: ({ isModalOpen }) =>
 *         Stream.when(
 *           Dom.streamFromEventFilterMapPreventDefault({
 *             target: window,
 *             type: 'wheel',
 *             filterMapEvent: () => Option.some(Message.SuppressedWheelScroll()),
 *           }),
 *           Effect.sync(() => isModalOpen),
 *         ),
 *     },
 *   ),
 * }))
 * ```
 */
export const streamFromEventFilterMapPreventDefault = (config) => {
    const options = config.options;
    if (options?.passive === true) {
        throw new Error(`Foldkit: \`Dom.streamFromEventFilterMapPreventDefault\` was passed ` +
            `\`options: { passive: true }\` for a "${config.type}" listener. ` +
            `The helper exists to call \`event.preventDefault()\` on every ` +
            `dispatch the mapper marks handled, and a passive listener promises ` +
            `the browser the exact opposite: \`preventDefault()\` inside it is ` +
            `ignored and logs a console warning. Drop the \`passive\` option ` +
            `(the helper registers the listener with \`passive: false\` for ` +
            `you), or use \`Dom.streamFromEventFilterMap\` for a listener ` +
            `that only observes.`);
    }
    return streamFromEventFilterMap({
        ...config,
        options: { ...options, passive: false },
        filterMapEvent: event => {
            const maybeOutput = config.filterMapEvent(event);
            if (Option.isSome(maybeOutput)) {
                event.preventDefault();
            }
            return maybeOutput;
        },
    });
};
