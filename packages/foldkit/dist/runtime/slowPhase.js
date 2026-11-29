import { Array, Match, Option, Predicate, Record, Schema, pipe } from 'effect';
/** Phase names measured by the slow warning runtime option. */
export const SlowPhase = Schema.Literals([
    'Update',
    'View',
    'Patch',
    'SubscriptionDependencies',
]);
const DEFAULT_SLOW_SHOW = 'Development';
const DEFAULT_SLOW_VIEW_THRESHOLD_MS = 16;
const DEFAULT_SLOW_UPDATE_THRESHOLD_MS = 4;
const DEFAULT_SLOW_PATCH_THRESHOLD_MS = 8;
const DEFAULT_SLOW_SUBSCRIPTION_DEPENDENCIES_THRESHOLD_MS = 2;
const ALL_SLOW_PHASES = [
    'Update',
    'View',
    'Patch',
    'SubscriptionDependencies',
];
const resolveSlowPhase = (isMeasured, thresholdMs, onSlow) => Option.liftPredicate({
    thresholdMs,
    onSlow,
}, () => isMeasured);
export const __resolveSlowConfig = (slow, isSlowVisible) => {
    const maybeSlowConfig = Match.value(slow).pipe(Match.withReturnType(), Match.when(false, () => Option.none()), Match.when(Predicate.isUndefined, () => Option.some({})), Match.orElse(config => Option.some(config)));
    return pipe(maybeSlowConfig, Option.filter(config => isSlowVisible(config.show ?? DEFAULT_SLOW_SHOW)), Option.map(config => {
        const onSlow = config.onSlow ?? defaultSlowCallback;
        const measuredPhases = config.measuredPhases ?? ALL_SLOW_PHASES;
        const isPhaseMeasured = (phase) => Array.contains(measuredPhases, phase);
        return {
            view: resolveSlowPhase(isPhaseMeasured('View'), config.thresholdOverrides?.View ?? DEFAULT_SLOW_VIEW_THRESHOLD_MS, onSlow),
            update: resolveSlowPhase(isPhaseMeasured('Update'), config.thresholdOverrides?.Update ?? DEFAULT_SLOW_UPDATE_THRESHOLD_MS, onSlow),
            patch: resolveSlowPhase(isPhaseMeasured('Patch'), config.thresholdOverrides?.Patch ?? DEFAULT_SLOW_PATCH_THRESHOLD_MS, onSlow),
            subscriptionDependencies: resolveSlowPhase(isPhaseMeasured('SubscriptionDependencies'), config.thresholdOverrides?.SubscriptionDependencies ??
                DEFAULT_SLOW_SUBSCRIPTION_DEPENDENCIES_THRESHOLD_MS, onSlow),
        };
    }));
};
export const measureSlowPhase = (maybeConfig, run) => {
    if (Option.isSome(maybeConfig)) {
        const start = performance.now();
        const result = run();
        return [result, Option.some(performance.now() - start)];
    }
    else {
        return [run(), Option.none()];
    }
};
export const reportSlowPhase = (maybeConfig, maybeDurationMs, makeContext) => {
    if (Option.isSome(maybeConfig)) {
        const { thresholdMs, onSlow } = maybeConfig.value;
        const maybeExceededDuration = Option.filter(maybeDurationMs, durationMs => durationMs > thresholdMs);
        if (Option.isSome(maybeExceededDuration)) {
            onSlow(makeContext(maybeExceededDuration.value, thresholdMs));
        }
    }
};
const messageTag = (rawMessage) => pipe(rawMessage, Option.liftPredicate(Predicate.isObject), Option.flatMap(Record.get('_tag')), Option.match({
    onNone: () => 'unknown',
    onSome: String,
}));
const optionMessageTrigger = (maybeMessage) => Option.match(maybeMessage, {
    onNone: () => 'init',
    onSome: messageTag,
});
const TUNING_HINT = 'Set slow.thresholdOverrides to change budgets or pass slow: false to disable warnings.';
export const defaultSlowCallback = (context) => {
    const { durationMs, thresholdMs: budget } = context;
    const duration = durationMs.toFixed(1);
    const summary = Match.value(context).pipe(Match.tagsExhaustive({
        View: ({ message }) => `Slow view: ${duration}ms (budget: ${budget}ms), triggered by ${optionMessageTrigger(message)}. Keep render-only work in the view path and memoize expensive subtrees with createLazy or createKeyedLazy.`,
        Update: ({ message }) => `Slow update: ${duration}ms (budget: ${budget}ms), triggered by ${messageTag(message)}. Inspect the triggering Message branch; move render-only derivations to memoized views and keep update focused on state transitions.`,
        Patch: ({ message }) => `Slow patch: ${duration}ms (budget: ${budget}ms), triggered by ${optionMessageTrigger(message)}. Key mapped lists by stable ids, split large views, or memoize stable subtrees with createLazy.`,
        SubscriptionDependencies: ({ subscriptionKey }) => `Slow subscription dependencies: ${duration}ms (budget: ${budget}ms) for subscription "${subscriptionKey}". Keep modelToDependencies a cheap projection from modeled fields; avoid scans, sorting, serialization, and large dependency objects.`,
    }));
    const maybeRawMessage = Match.value(context).pipe(Match.withReturnType(), Match.tagsExhaustive({
        Update: ({ message }) => Option.some(message),
        View: ({ message }) => message,
        Patch: ({ message }) => message,
        SubscriptionDependencies: () => Option.none(),
    }));
    console.warn(`[foldkit] ${summary} ${TUNING_HINT}`, context, ...Option.toArray(maybeRawMessage));
};
