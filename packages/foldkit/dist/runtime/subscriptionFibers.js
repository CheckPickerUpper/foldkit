import { Array, Effect, MutableRef, Option, PubSub, Queue, Record, Schema, Scope, Stream, pipe, } from 'effect';
import { measureSlowPhase, reportSlowPhase, } from './slowPhase.js';
/**
 * Starts each Subscription from the initial Model and follows later Models
 * through one shared fiber. Each Model updates every entry's latest
 * dependencies. Changed dependencies are offered to the entry's stream fiber,
 * which restarts the stream and enqueues its Messages. A defect in dependency
 * derivation, equivalence, or a stream crashes the runtime.
 */
export const forkSubscriptionFibers = ({ subscriptions, initModel, modelPubSub, runtimeScope, maybeSlowSubscriptionDependencies, enqueueMessageEffect, provideAllResources, crashWith, }) => Effect.gen(function* () {
    const deriveDependencies = (key, modelToDependencies, model) => {
        const [dependencies, maybeDependenciesDuration] = measureSlowPhase(maybeSlowSubscriptionDependencies, () => modelToDependencies(model));
        reportSlowPhase(maybeSlowSubscriptionDependencies, maybeDependenciesDuration, (durationMs, thresholdMs) => ({
            _tag: 'SubscriptionDependencies',
            subscriptionKey: key,
            model,
            durationMs,
            thresholdMs,
        }));
        return dependencies;
    };
    const followedSubscriptions = yield* Effect.forEach(Record.toEntries(subscriptions), ([key, { dependenciesSchema, modelToDependencies, keepAliveEquivalence, dependenciesToStream, },]) => Effect.gen(function* () {
        const equivalence = keepAliveEquivalence ?? Schema.toEquivalence(dependenciesSchema);
        const initDependencies = deriveDependencies(key, modelToDependencies, initModel);
        const restarts = yield* Queue.unbounded();
        const followed = {
            key,
            modelToDependencies,
            equivalence,
            latestDependencies: MutableRef.make(initDependencies),
            offeredDependencies: MutableRef.make(initDependencies),
            restarts,
        };
        yield* Effect.forkIn(runtimeScope)(Stream.concat(Stream.make(initDependencies), Stream.fromQueue(restarts)).pipe(Stream.switchMap(dependencies => dependenciesToStream(dependencies, () => MutableRef.get(followed.latestDependencies))), Stream.runForEach(message => 
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        enqueueMessageEffect(message)), provideAllResources, Effect.catchCause(cause => crashWith(cause, Option.none()))));
        return followed;
    }));
    if (Array.isArrayEmpty(followedSubscriptions)) {
        return;
    }
    const followModel = (model) => {
        for (const followed of followedSubscriptions) {
            const dependencies = deriveDependencies(followed.key, followed.modelToDependencies, model);
            MutableRef.set(followed.latestDependencies, dependencies);
            if (!followed.equivalence(dependencies, MutableRef.get(followed.offeredDependencies))) {
                MutableRef.set(followed.offeredDependencies, dependencies);
                Queue.offerUnsafe(followed.restarts, dependencies);
            }
        }
    };
    const modelSubscription = yield* PubSub.subscribe(modelPubSub).pipe(Effect.provideService(Scope.Scope, runtimeScope));
    yield* Effect.forkIn(runtimeScope)(pipe(Stream.fromSubscription(modelSubscription), Stream.runForEach(model => Effect.sync(() => followModel(model))), Effect.catchCause(cause => crashWith(cause, Option.none()))));
});
