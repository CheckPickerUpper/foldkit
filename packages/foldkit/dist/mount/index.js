import { Context, Effect, Function, Predicate, Queue, Schema, Stream, } from 'effect';
/** Effect service tag that observes Mount lifecycle events. The runtime
 *  provides an implementation that buffers events for DevTools history;
 *  the OnMount snabbdom hooks call `started` synchronously when an element
 *  with an OnMount attribute is inserted and `ended` when it is destroyed.
 *  Test renderers do not provide this service, since snabbdom hooks never
 *  fire in their VNode-only environment. */
export class MountTracker extends Context.Service()('@foldkit/MountTracker') {
}
/** The state of the DOM currently owned by the Foldkit renderer. `Live` means
 *  it represents the current live Model. `Paused` means time travel has
 *  installed a historical view while the live application continues running. */
export const ViewState = Schema.Literals(['Live', 'Paused']);
/** @internal Runtime state used by `OnMount` to supply
 *  `viewStateChanges`. */
export class MountRuntime extends Context.Service()('@foldkit/MountRuntime') {
}
/** Type-level brand for MountDefinition values. */
/* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
export const MountDefinitionTypeId = Symbol.for('foldkit/MountDefinition');
/** @internal Stamps a callable Definition with its Mount name and the
 *  {@link MountDefinitionTypeId} brand, so `Scene` matchers and the runtime
 *  recognise it. Internal to the Mount module. */
const brandAsDefinition = (definition, name) => {
    Object.defineProperty(definition, 'name', {
        value: name,
        configurable: true,
    });
    Object.defineProperty(definition, MountDefinitionTypeId, {
        value: MountDefinitionTypeId,
    });
};
/** A never-ending view-state Stream for renderers without time travel.
 *  It emits `Live` immediately and never completes. Custom renderers and
 *  low-level MountAction wrappers can pass it as the required second argument
 *  to `MountAction.f` when the rendered view is always live. */
export const liveViewStateChanges = Stream.concat(Stream.make(ViewState.make('Live')), Stream.never);
const wrapEffectAsStream = (toEffect) => (element, viewStateChanges) => Stream.callback(queue => Effect.gen(function* () {
    const message = yield* toEffect(element, viewStateChanges);
    Queue.offerUnsafe(queue, message);
    return yield* Effect.never;
}));
export function define(name, config) {
    const isArgsDeclared = Predicate.isNotUndefined(config.args);
    if (isArgsDeclared) {
        const definition = (args) => ({
            name,
            args,
            f: wrapEffectAsStream((element, viewStateChanges) => config.execute({ ...args, element, viewStateChanges })),
        });
        brandAsDefinition(definition, name);
        return definition;
    }
    else {
        const definition = () => ({
            name,
            f: wrapEffectAsStream((element, viewStateChanges) => config.execute({ element, viewStateChanges })),
        });
        brandAsDefinition(definition, name);
        return definition;
    }
}
export function defineStream(name, config) {
    const isArgsDeclared = Predicate.isNotUndefined(config.args);
    if (isArgsDeclared) {
        const definition = (args) => ({
            name,
            args,
            f: (element, viewStateChanges) => config.execute({
                ...args,
                element,
                viewStateChanges,
            }),
        });
        brandAsDefinition(definition, name);
        return definition;
    }
    else {
        const definition = () => ({
            name,
            f: (element, viewStateChanges) => config.execute({
                element,
                viewStateChanges,
            }),
        });
        brandAsDefinition(definition, name);
        return definition;
    }
}
/** Lifts a `MountAction` from one Message universe to another by mapping its
 *  dispatched Messages through a transform. Used by Submodel components to
 *  emit lifecycle action results into the parent's Message union via the
 *  consumer-supplied `toParentMessage` lift. Preserves `name` and `args`. */
export const mapMessage = Function.dual(2, (action, f) => ({
    ...action,
    f: (element, viewStateChanges) => action.f(element, viewStateChanges).pipe(Stream.map(f)),
}));
