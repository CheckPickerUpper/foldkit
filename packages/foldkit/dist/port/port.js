import { Context, Effect, Option, Queue, Schema, Stream } from 'effect';
import { persistentEntry } from '../subscription/subscription.js';
/** Type-level brand for inbound Port values. */
/* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
export const InboundTypeId = Symbol.for('foldkit/Port/Inbound');
/** Type-level brand for outbound Port values. */
/* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
export const OutboundTypeId = Symbol.for('foldkit/Port/Outbound');
/**
 * Declares an inbound Port carrying values of the given Schema. The host
 * sends values in the Schema's Encoded form; they are validated by decoding
 * at the boundary, so only well-formed `Value`s ever reach the app.
 *
 * @example
 * ```ts
 * export const ports = {
 *   inbound: { stepChanged: Port.inbound(Schema.Number) },
 *   outbound: { countChanged: Port.outbound(Schema.Number) },
 * }
 * ```
 */
export const inbound = (schema) => ({
    [InboundTypeId]: InboundTypeId,
    schema,
});
/**
 * Declares an outbound Port carrying values of the given Schema. The app
 * emits `Value`s with `Port.emit`; they are encoded at the boundary, so host
 * listeners receive the Schema's Encoded form.
 *
 * @example
 * ```ts
 * export const ports = {
 *   inbound: { stepChanged: Port.inbound(Schema.Number) },
 *   outbound: { countChanged: Port.outbound(Schema.Number) },
 * }
 * ```
 */
export const outbound = (schema) => ({
    [OutboundTypeId]: OutboundTypeId,
    schema,
});
const defaultPortChannels = {
    isConfigured: false,
    lookupInbound: () => Option.none(),
    lookupOutbound: () => Option.none(),
};
/** Reference through which the runtime provides the current instance's Port
 *  wiring to Subscription Streams and Command Effects. A Reference has a
 *  default value, so reading it never adds a service requirement; the default
 *  marks Ports as unconfigured. Internal to the runtime. */
export const __CurrentPortChannels = Context.Reference('foldkit/Port/CurrentPortChannels', { defaultValue: () => defaultPortChannels });
/** Creates the channel for one inbound Port. Internal to the runtime. */
export const __makeInboundChannel = () => {
    const subscribers = new Set();
    let maybeBacklog = Option.some([]);
    const deliver = (value) => {
        if (subscribers.size > 0) {
            subscribers.forEach(push => push(value));
        }
        else if (Option.isSome(maybeBacklog)) {
            maybeBacklog.value.push(value);
        }
    };
    const attach = (push) => {
        subscribers.add(push);
        if (Option.isSome(maybeBacklog)) {
            const { value: backlog } = maybeBacklog;
            maybeBacklog = Option.none();
            backlog.forEach(push);
        }
        return () => {
            subscribers.delete(push);
        };
    };
    return { deliver, attach };
};
const notConfiguredMessage = (functionName) => `[foldkit] ${functionName} was called, but this program has no ports config. ` +
    'Declare Ports with Port.inbound and Port.outbound and pass the record to ' +
    'makeApplication or makeElement via the ports field.';
const unknownPortMessage = (functionName) => `[foldkit] ${functionName} was called with a Port that is not in this ` +
    "program's ports config. Every Port the app uses must appear in the ports " +
    'record passed to makeApplication or makeElement.';
/**
 * The decoded values arriving on an inbound Port, as a Stream. This is the
 * atomic primitive for consuming a Port inside a Subscription entry; reach
 * for `Port.subscriptionEntry` when you want the common always-on form. Values
 * sent while no Stream for the Port is running are dropped, except for
 * values sent before the first Stream attaches, which are buffered and
 * delivered to it in order (so host sends issued right after `Runtime.embed`
 * are not lost during startup).
 */
export const stream = (port) => Stream.unwrap(Effect.gen(function* () {
    const channels = yield* __CurrentPortChannels;
    if (!channels.isConfigured) {
        return yield* Effect.die(new Error(notConfiguredMessage('Port.stream')));
    }
    const channel = yield* Option.match(channels.lookupInbound(port), {
        onNone: () => Effect.die(new Error(unknownPortMessage('Port.stream'))),
        onSome: Effect.succeed,
    });
    return Stream.callback(queue => Effect.acquireRelease(Effect.sync(() => channel.attach(value => {
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        Queue.offerUnsafe(queue, value);
    })), detach => Effect.sync(() => detach())).pipe(Effect.flatMap(() => Effect.never)));
}));
/**
 * Builds a Subscription entry that wraps every decoded value arriving on an
 * inbound Port into a Message. The entry has no Model dependencies of its own,
 * though a parent can gate it when lifting the Subscription. Pass it as an
 * entry value inside `Subscription.make`. For an entry gated by its own Model,
 * build one from `Port.stream`.
 *
 * @example
 * ```ts
 * const subscriptions = Subscription.make<Model, Message>()(_entry => ({
 *   hostStep: Port.subscriptionEntry(ports.inbound.stepChanged, step =>
 *     ChangedStep({ step }),
 *   ),
 * }))
 * ```
 */
export const subscriptionEntry = (port, toMessage) => persistentEntry(Stream.map(stream(port), toMessage));
/**
 * Emits a value on an outbound Port. The value is encoded against the Port's
 * Schema and delivered to every host listener subscribed through the
 * `EmbedHandle`. Compose it into the app's own Commands like any other
 * Effect:
 *
 * ```ts
 * const ReportCount = Command.define('ReportCount', {
 *   args: { count: Schema.Number },
 *   messages: [CompletedReportCount],
 *   execute: ({ count }) =>
 *     Port.emit(ports.outbound.countChanged, count).pipe(
 *       Effect.as(CompletedReportCount()),
 *     ),
 * })
 * ```
 *
 * When the program runs without an embed handle (started with `Runtime.run`),
 * emitting is a no-op.
 */
export const emit = (port, value) => Effect.gen(function* () {
    const channels = yield* __CurrentPortChannels;
    if (!channels.isConfigured) {
        return yield* Effect.die(new Error(notConfiguredMessage('Port.emit')));
    }
    const deliver = yield* Option.match(channels.lookupOutbound(port), {
        onNone: () => Effect.die(new Error(unknownPortMessage('Port.emit'))),
        onSome: Effect.succeed,
    });
    const encodedValue = yield* Effect.orDie(Schema.encodeEffect(port.schema)(value));
    deliver(encodedValue);
});
