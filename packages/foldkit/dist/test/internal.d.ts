import type { Effect } from 'effect';
import { type CommandDefinition } from '../command/index.js';
import type * as Interruptible from '../command/interruptible/index.js';
import { type MountDefinition } from '../mount/index.js';
/** A Command in a test simulation. Carries `name` and optionally the `args`
 *  the runtime captured at construction. Instance matchers (Command values
 *  produced by calling a Definition) are matched against this shape; the
 *  `effect` field on a real Command is irrelevant for matching, so we only
 *  retain `name + args`.
 *
 *  `messageMappers` is the Command's message-mapping chain (from
 *  `Command.mapMessage`/`mapMessages`). It rides along on pending Commands so
 *  `resolve` can apply the parent's wrapping to a substitute result Message
 *  without the test restating it. Absent on synthetic matchers built for
 *  formatting; treated as empty then.
 *
 *  `key` is present on Commands built with an interruptible `Command.define`:
 *  such Commands may stay pending across Messages (they model long-running
 *  work). `interruptsKey` is present on Interrupt Commands: resolving one
 *  drops every pending Command holding that key, mirroring the runtime
 *  guarantee that an interrupted Command's result Message never dispatches. */
export type AnyCommand = Readonly<{
    name: string;
    args?: Record<string, unknown>;
    key?: string;
    interruptsKey?: string;
    messageMappers?: ReadonlyArray<(message: unknown) => unknown>;
}>;
/** Pattern for matching a Command in test assertions. A Definition matches
 *  by name only ("a Command with this identity was dispatched"); an Instance
 *  matches by name AND structural-equal args ("a Command with this identity
 *  AND these args was dispatched"). Choose the form per assertion based on
 *  whether the test cares about the args value.
 *
 *  Two modes only: name-only or name + full args. Partial-args matching is
 *  intentionally unsupported. If a subset of args carries the meaning the
 *  test is verifying, the right assertion is usually against the Model that
 *  the Command's result fed through update, not a partial Command shape. */
export type CommandMatcher = CommandDefinition<string, unknown> | AnyCommand;
/** A typed Command instance carrying the result Message type through its
 * `effect` field. */
export type AnyCommandInstance<ResultMessage = unknown> = Readonly<{
    name: string;
    args?: Record<string, unknown>;
    effect: Effect.Effect<ResultMessage, any, any>;
}>;
/** A Command Definition whose result Message can be supplied by Story and
 * Scene resolution APIs. */
export type ResolvableCommandDefinition<Name extends string, ResultMessage> = CommandDefinition<Name, ResultMessage> | Interruptible.DefinitionNoArgs<Name, Effect.Effect<ResultMessage, any, any>> | Interruptible.DefinitionWithArgs<Name, any, any, Effect.Effect<ResultMessage, any, any>> | Interruptible.DefinitionWithArgsNameKeyed<Name, any, Effect.Effect<ResultMessage, any, any>>;
/** A Definition or Command instance accepted by Story and Scene resolution
 * APIs. */
export type ResolvableCommandMatcher = ResolvableCommandDefinition<string, unknown> | AnyCommandInstance<unknown>;
type ResultMessageForMatcher<Matcher extends ResolvableCommandMatcher> = Matcher extends ResolvableCommandDefinition<string, infer ResultMessage> ? ResultMessage : Matcher extends AnyCommandInstance<infer ResultMessage> ? ResultMessage : never;
/** Formats a Command matcher for display in error messages. Definition
 *  matchers render as just the name; Instance matchers append the args. */
export declare const formatMatcher: (matcher: CommandMatcher) => string;
/** Formats a pending Command for display in error messages. Same shape as
 *  `formatMatcher` so failure messages diff visually at a glance. */
export declare const formatCommand: (command: AnyCommand) => string;
/** A pending Mount in a Scene simulation. Identified by `name` and an
 *  `occurrence` index that disambiguates same-named mounts in the rendered
 *  tree (e.g. two open popovers each contributing an `AnchorPopover`). The
 *  occurrence is the 0-based position among same-named markers in
 *  tree-traversal order. `args` carries the runtime values used to construct
 *  the MountAction when its definition declared an args record. */
export type PendingMount = Readonly<{
    name: string;
    args?: Record<string, unknown>;
    occurrence: number;
    messageMappers?: ReadonlyArray<(message: unknown) => unknown>;
}>;
/** A Mount lifecycle event in a test simulation. Carries `name` and
 *  optionally the `args` used to construct the MountAction. Mirrors
 *  `AnyCommand` for Mount matchers. */
export type AnyMount = Readonly<{
    name: string;
    args?: Record<string, unknown>;
}>;
/** Pattern for matching a pending Mount in test assertions. A Definition
 *  matches by name only ("a Mount with this identity is in the rendered
 *  tree"); an Instance matches by name AND structural-equal args ("a Mount
 *  with this identity AND these args"). Choose the form per assertion based
 *  on whether the test cares about the args value.
 *
 *  Two modes only: name-only or name + full args. Partial-args matching is
 *  intentionally unsupported, mirroring `CommandMatcher`. */
export type MountMatcher = MountDefinition<string, unknown> | AnyMount;
/** Whether a `matcher` matches a pending Mount. Definition matchers match by
 *  name. Instance matchers (with declared args) match by name + structural
 *  args equality; instance matchers without args match by name. */
export declare const mountMatches: (matcher: MountMatcher, mount: AnyMount) => boolean;
/** Formats a Mount matcher for display in error messages. Definition
 *  matchers render as just the name; Instance matchers append the args. */
export declare const formatMountMatcher: (matcher: MountMatcher) => string;
/**
 * Result shape used after Story and Scene replace executable Commands with
 * assertion metadata. Plain returns retain `outMessage?: never`, so code that
 * consumes only the Model and Commands cannot discard an OutMessage.
 *
 * @internal
 */
export type SimulationUpdateReturn<Model, OutMessage> = Readonly<{
    model: Model;
    commands?: ReadonlyArray<AnyCommand>;
    outMessage?: never;
}> | Readonly<{
    model: Model;
    commands?: ReadonlyArray<AnyCommand>;
    outMessage?: OutMessage;
}>;
/** A Command matcher (Definition or Instance) paired with the raw result
 *  Message to resolve a pending Command with. Definition matchers resolve by
 *  name; an Instance matcher resolves only the pending Command whose name AND
 *  args match. The matched Command's own message-mapping chain is applied to
 *  the result, so pass the child's raw result Message, not a parent-wrapped
 *  one. The result Message must belong to the matched Command. */
export type Resolver<Matcher extends ResolvableCommandMatcher = ResolvableCommandMatcher> = readonly [Matcher, ResultMessageForMatcher<Matcher>];
/** A Mount matcher (Definition or Instance) paired with the raw result Message
 *  to resolve it with. Mirrors `Resolver` for Commands. When the mount lives
 *  inside a Submodel, the boundary's own `toParentMessage` chain (snapshotted at
 *  render time) is applied to the result, so pass the child's raw result
 *  Message, not a parent-wrapped one. */
export type MountResolver<ResultMessage = unknown> = readonly [
    MountMatcher,
    ResultMessage
];
/** A resolver entry pairs a Command matcher with the raw result Message that
 *  should be fed back through update when a pending Command matches. The
 *  matched Command's own message-mapping chain is applied to the result at
 *  resolve time. Stored as a list (not a name-keyed map) so Instance matchers
 *  with the same name but different args can coexist. Each entry is consumed on
 *  its first matching dispatch. */
export type ResolverEntry = Readonly<{
    matcher: CommandMatcher;
    resultMessage: unknown;
}>;
/** Base shape of an internal simulation — shared between Story and Scene. */
export type BaseInternal<Model, Message, OutMessage = undefined> = Readonly<{
    model: Model;
    message: Message | undefined;
    commands: ReadonlyArray<AnyCommand>;
    outMessage: OutMessage | undefined;
    updateFn: (model: Model, message: Message) => SimulationUpdateReturn<Model, OutMessage>;
    resolvers: ReadonlyArray<ResolverEntry>;
}>;
/** Resolves the first pending Command that matches the given matcher and feeds
 *  its result through update, applying the matched Command's own message-mapping
 *  chain to `resultMessage` first. Returns `undefined` when no pending Command
 *  matches. Definition matchers match by name; Instance matchers match by
 *  name + args. */
export declare const resolveByMatcher: <Model, Message, OutMessage>(internal: BaseInternal<Model, Message, OutMessage>, matcher: CommandMatcher, resultMessage: unknown) => BaseInternal<Model, Message, OutMessage> | undefined;
/** Resolves all listed Commands, cascading through any Commands produced by
 *  the result. Each entry is consumed by exactly one matching dispatch in
 *  declaration order; for N identical responses, compose with
 *  `Array.makeBy(n, () => [Def, message])`. Across calls, new entries replace
 *  any leftover resolvers sharing their fingerprint (latest wins). */
export declare const resolveAllInternal: <Model, Message, OutMessage>(internal: BaseInternal<Model, Message, OutMessage>, resolvers: ReadonlyArray<Resolver>) => BaseInternal<Model, Message, OutMessage>;
/** Resolves only the listed Command resolvers, cascading through result
 *  Messages, and throws unless every resolver matches one dispatched Command.
 *  Unlike `resolveAllInternal`, unmatched entries never carry forward. */
export declare const resolveAllExactInternal: <Model, Message, OutMessage>(internal: BaseInternal<Model, Message, OutMessage>, resolvers: ReadonlyArray<Resolver>) => BaseInternal<Model, Message, OutMessage>;
/** Throws if more than one pending Command matches the given matcher. Used
 *  by single-resolve paths (`Story.Command.resolve`, `Scene.Command.resolve`)
 *  where ambiguity is a bug. The test author can't have intended one specific
 *  Command if multiple match. `resolveAll` consumes ordered pairings and
 *  skips this check. */
export declare const assertResolveUnambiguous: (commands: ReadonlyArray<AnyCommand>, matcher: CommandMatcher) => void;
/** Throws if any of the given matchers fail to match a pending Command.
 *  Definition matchers match by name; Instance matchers match by name + args. */
export declare const assertHasCommands: (commands: ReadonlyArray<AnyCommand>, matchers: ReadonlyArray<CommandMatcher>) => void;
/** Throws if the pending Commands don't match the given matchers exactly
 *  (order-independent). Definition matchers compare by name; Instance
 *  matchers compare by name + args. Each matcher must consume exactly one
 *  pending Command. */
export declare const assertExactCommands: (commands: ReadonlyArray<AnyCommand>, matchers: ReadonlyArray<CommandMatcher>) => void;
/** Throws if there are any pending Commands. */
export declare const assertZeroCommands: (commands: ReadonlyArray<AnyCommand>) => void;
/** Throws when trying to send a message with unresolved Commands. Keyed
 *  Commands (built with an interruptible `Command.define`) and Interrupt
 *  Commands are exempt: they model in-flight async work that legitimately
 *  stays pending while later Messages arrive, so a story can dispatch the
 *  Message that interrupts a keyed Command, or keep typing while a
 *  cancellation is in flight. They must still be resolved by the end of the
 *  test. */
export declare const assertNoUnresolvedCommands: (commands: ReadonlyArray<AnyCommand>, context: string) => void;
/** Throws when Commands remain at the end of a test. */
export declare const assertAllCommandsResolved: (commands: ReadonlyArray<AnyCommand>) => void;
/** Formats a list of pending Mounts (with args + occurrence suffix where
 *  applicable) for display in error messages. Returns "    (none)" when
 *  empty, mirroring the Command-side formatters. */
export declare const formatMountList: (mounts: ReadonlyArray<PendingMount>) => string;
/** Resolves the first pending Mount that matches the given matcher and feeds
 *  its result through update, folding the matched Mount's Submodel-boundary
 *  chain over `resultMessage` first. Returns `undefined` when no pending Mount
 *  matches. Definition matchers match by name; Instance matchers match by
 *  name + args. */
export declare const resolveMountByMatcher: <Model, Message>(internal: BaseInternal<Model, Message, unknown>, pendingMounts: ReadonlyArray<PendingMount>, matcher: MountMatcher, resultMessage: unknown) => Readonly<{
    internal: BaseInternal<Model, Message, unknown>;
    pendingMounts: ReadonlyArray<PendingMount>;
}> | undefined;
/** Throws if any of the given matchers are missing from the pending mount
 *  list. Definition matchers match by name; Instance matchers match by
 *  name + structural-equal args. */
export declare const assertHasMounts: (pendingMounts: ReadonlyArray<PendingMount>, matchers: ReadonlyArray<MountMatcher>) => void;
/** Throws if the pending Mounts don't match the given matchers exactly. Each
 *  matcher must consume exactly one pending Mount. Order-independent.
 *  Definition matchers match by name; Instance matchers match by
 *  name + structural-equal args. */
export declare const assertExactMounts: (pendingMounts: ReadonlyArray<PendingMount>, matchers: ReadonlyArray<MountMatcher>) => void;
/** Throws if there are any pending Mounts. */
export declare const assertZeroMounts: (pendingMounts: ReadonlyArray<PendingMount>) => void;
/** Throws when trying to send a Message with unresolved Mounts in the
 *  rendered view. */
export declare const assertNoUnresolvedMounts: (pendingMounts: ReadonlyArray<PendingMount>, context: string) => void;
/** Throws when trying to send a Message with unacknowledged unmounts
 *  from previous renders. */
export declare const assertNoUnacknowledgedUnmounts: (unacknowledgedEnded: ReadonlyArray<PendingMount>, context: string) => void;
/** Throws when Mounts remain at the end of a test. */
export declare const assertAllMountsResolved: (pendingMounts: ReadonlyArray<PendingMount>) => void;
/** Throws when Mounts ended (unmounted) without being acknowledged. */
export declare const assertAllUnmountsAcknowledged: (unacknowledgedEnded: ReadonlyArray<PendingMount>) => void;
export {};
//# sourceMappingURL=internal.d.ts.map