import { Array, Effect, Function, Option, Predicate } from 'effect';
import { CommandDefinitionTypeId, brandAsDefinition } from './brand.js';
import * as Interruptible from './interruptible/index.js';
export { CommandDefinitionTypeId };
// NOTE: The suspend is load bearing, not a redundant wrapper. Without it the
// `execute` body runs the moment update constructs the Command, so any
// expression it evaluates on the way to returning its Effect runs inside a pure
// reducer. Every side effect the body performs runs there, and every exception
// it raises escapes update, even when update discards the Command instead of
// returning it. Reading a missing browser global is one instance, the one that
// surfaced this, not the boundary of it. Suspending defers the body to
// execution, where the runtime can contain any failure it produces.
// A no-args `execute` is already an Effect value and needs no equivalent.
const suspendExecute = (config, args) => Effect.suspend(() => config.execute(args));
export function define(name, config) {
    const isArgsDeclared = Predicate.isNotUndefined(config.args);
    const maybeInterrupt = Option.fromNullishOr(config.interrupt);
    if (Option.isNone(maybeInterrupt)) {
        if (isArgsDeclared) {
            const definition = (args) => ({
                name,
                args,
                effect: suspendExecute(config, args),
                messageMappers: [],
            });
            brandAsDefinition(definition, name);
            return definition;
        }
        else {
            const definition = () => ({
                name,
                effect: config.execute,
                messageMappers: [],
            });
            brandAsDefinition(definition, name);
            return definition;
        }
    }
    const { value: interrupt } = maybeInterrupt;
    const maybeToKey = Predicate.isObject(interrupt) &&
        Predicate.hasProperty(interrupt, 'toKey') &&
        Predicate.isFunction(interrupt.toKey)
        ? Option.some(interrupt.toKey)
        : Option.none();
    if (!isArgsDeclared) {
        const definition = () => ({
            name,
            key: name,
            effect: Interruptible.__registerKeyWhileRunning(name, config.execute),
            messageMappers: [],
        });
        brandAsDefinition(definition, name);
        Object.defineProperty(definition, 'Interrupt', {
            value: Interruptible.__makeInterruptDefinitionNoArgs(name, name),
        });
        return definition;
    }
    if (Option.isNone(maybeToKey)) {
        const definition = (args) => ({
            name,
            args,
            key: name,
            effect: Interruptible.__registerKeyWhileRunning(name, suspendExecute(config, args)),
            messageMappers: [],
        });
        brandAsDefinition(definition, name);
        Object.defineProperty(definition, 'Interrupt', {
            value: Interruptible.__makeInterruptDefinitionNoArgs(name, name),
        });
        return definition;
    }
    const { value: toKey } = maybeToKey;
    const toFullKey = (keyArgs) => `${name}:${toKey(keyArgs)}`;
    const definition = (args) => {
        const key = toFullKey(args);
        return {
            name,
            args,
            key,
            effect: Interruptible.__registerKeyWhileRunning(key, suspendExecute(config, args)),
            messageMappers: [],
        };
    };
    brandAsDefinition(definition, name);
    Object.defineProperty(definition, 'Interrupt', {
        value: Interruptible.__makeInterruptDefinitionWithArgs(name, toFullKey),
    });
    return definition;
}
/** Transforms the Effect inside a Command while preserving its result Message,
 *  name, args, and message-mapping chain. Reach for this to provide a service,
 *  add a delay or retry, or change the error or requirement channel. Its type
 *  prevents the transform from changing the result Message. Never use it to
 *  lift that Message, even via
 *  `Effect.map(message => Message.GotChildMessage({ message }))`. That dispatches
 *  correctly in production but is invisible to `Story`/`Scene` `resolve`, which
 *  replays only the recorded chain and never runs the Effect, so the test would
 *  see the child's raw Message instead of the wrapped one. Lift result Messages
 *  with {@link mapMessage} / {@link mapMessages}, which record the lift. The
 *  `foldkit/prefer-command-mapmessage` lint rule flags this misuse. */
export const mapEffect = Function.dual(2, (command, f) => ({ ...command, effect: f(command.effect) }));
/** Lifts a single Command's result Message through `f`, transforming
 *  `FromMessage` to `ToMessage`. The singular complement to
 *  {@link mapMessages}: reach for this when a child returns one Command
 *  (e.g. an animation leave Command), reach for `mapMessages` when it
 *  returns a list.
 *
 *  Fuses `f` into the Effect so production dispatch is unchanged, and also
 *  records `f` on the Command's internal message-mapping chain. The chain is
 *  recoverable metadata the runtime never reads: `Story.Command.resolve` and
 *  `Scene.Command.resolve` replay the matched Command's chain over a substitute
 *  result, so a root test resolves with the child's raw result Message and
 *  never restates the wrapping by hand.
 *
 *  Preserves the Command's `name` and `args` so traces still attribute
 *  it to the originating Submodel. When you need to transform the
 *  Effect itself (not just the result Message), reach for
 *  {@link mapEffect} instead.
 *
 *  Typed against {@link Command} in argument and result positions, so a
 *  generic combinator over a type-parameter Message unifies with
 *  `Command.Command<Message>` directly. */
export const mapMessage = Function.dual(2, (command, f) => {
    /* eslint-disable @typescript-eslint/consistent-type-assertions */
    const withMappers = command;
    return {
        ...withMappers,
        effect: Effect.map(command.effect, f),
        messageMappers: [...(withMappers.messageMappers ?? []), f],
    };
    /* eslint-enable @typescript-eslint/consistent-type-assertions */
});
/** Lifts every Command in a list through `f`, transforming the result
 *  Message type from `FromMessage` to `ToMessage`. When `commands` is
 *  `undefined`, it returns an empty array. `Update.foldChild`,
 *  `Update.foldChildStep`, `Update.foldChildInit`, `Update.foldChildInits`,
 *  and `Update.foldChildAt` handle this mapping for application Submodels.
 *  Use `mapMessages` for a standalone batch of Commands or when route-gated
 *  initialization includes only the active child's Commands:
 *
 *  ```ts
 *  const commands = Command.mapMessages(
 *    [Feed.RefreshSummary(), Feed.RefreshTimeline()],
 *    toGotFeedMessage,
 *  )
 *  ```
 *
 *  Fuses `f` into each Command's Effect and also records it on the Command's
 *  internal message-mapping chain, so production dispatch is unchanged while
 *  `Story.Command.resolve` / `Scene.Command.resolve` can recover the mapping
 *  from the matched Command.
 *  Preserves each Command's `name` and `args` so traces still attribute the
 *  Command to the originating Submodel. When you need to transform the Effect
 *  itself (not just the result Message), reach for {@link mapEffect} instead.
 *
 *  Typed against {@link Command} in argument and result positions, so a
 *  generic combinator over a type-parameter Message unifies with
 *  `Command.Command<Message>` directly. */
export const mapMessages = Function.dual(2, (commands, f) => Array.map(commands ?? [], command => mapMessage(command, f)));
