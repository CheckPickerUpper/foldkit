import { Cause, Effect, Option, PubSub, Scope } from 'effect';
import type { Subscriptions } from '../subscription/subscription.js';
import { type ResolvedSlowPhaseConfig, type SlowSubscriptionDependenciesContext } from './slowPhase.js';
/**
 * Starts each Subscription from the initial Model and follows later Models
 * through one shared fiber. Each Model updates every entry's latest
 * dependencies. Changed dependencies are offered to the entry's stream fiber,
 * which restarts the stream and enqueues its Messages. A defect in dependency
 * derivation, equivalence, or a stream crashes the runtime.
 */
export declare const forkSubscriptionFibers: <Model, Message, Services>({ subscriptions, initModel, modelPubSub, runtimeScope, maybeSlowSubscriptionDependencies, enqueueMessageEffect, provideAllResources, crashWith, }: Readonly<{
    subscriptions: Subscriptions<Model, Message, Services>;
    initModel: Model;
    modelPubSub: PubSub.PubSub<Model>;
    runtimeScope: Scope.Scope;
    maybeSlowSubscriptionDependencies: Option.Option<ResolvedSlowPhaseConfig<SlowSubscriptionDependenciesContext<Model>>>;
    enqueueMessageEffect: (message: Message) => Effect.Effect<void>;
    provideAllResources: <A>(effect: Effect.Effect<A, never, Services>) => Effect.Effect<A>;
    crashWith: (cause: Cause.Cause<never>, maybeMessage: Option.Option<Message>) => Effect.Effect<void>;
}>) => Effect.Effect<void>;
//# sourceMappingURL=subscriptionFibers.d.ts.map