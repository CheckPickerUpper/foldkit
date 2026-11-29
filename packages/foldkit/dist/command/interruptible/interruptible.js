import { Array, Context, Effect, Fiber, Option } from 'effect';
import { defineTaggedUnion } from '../../schema/index.js';
import { CommandDefinitionTypeId, brandAsDefinition } from '../brand.js';
/** The result of interrupting a key. `Outcome.Interrupted` means at least one
 * in-flight Command was stopped and will not dispatch its result Message.
 * `Outcome.NotFound` means no Command held the key. The interrupt operation
 * itself cannot fail. */
export const Outcome = defineTaggedUnion({
    Interrupted: {},
    NotFound: {},
});
/** @internal Creates an interrupt registry. The runtime creates one per
 *  instance and provides it through {@link __CurrentRegistry}. Internal to
 *  the runtime. */
export const __makeRegistry = () => {
    const holders = new Map();
    const lookup = (key) => Option.match(Option.fromNullishOr(holders.get(key)), {
        onNone: () => [],
        onSome: fibers => Array.fromIterable(fibers),
    });
    const register = (key, fiber) => {
        Option.match(Option.fromNullishOr(holders.get(key)), {
            onNone: () => {
                holders.set(key, new Set([fiber]));
            },
            onSome: fibers => {
                fibers.add(fiber);
            },
        });
    };
    const release = (key, fiber) => {
        const maybeFibers = Option.fromNullishOr(holders.get(key));
        if (Option.isSome(maybeFibers)) {
            maybeFibers.value.delete(fiber);
            if (maybeFibers.value.size === 0) {
                holders.delete(key);
            }
        }
    };
    // NOTE: `Effect.suspend` defers the lookup to each run of the returned
    // Effect. Without it the holders would be snapshotted when the Effect
    // value is built, so a stored or retried Interrupt Effect would act on
    // stale fibers instead of whatever holds the key at run time.
    const interrupt = (key) => Effect.suspend(() => Array.match(lookup(key), {
        onEmpty: () => Effect.succeed(Outcome.NotFound()),
        onNonEmpty: fibers => Effect.map(Fiber.interruptAll(fibers), () => Outcome.Interrupted()),
    }));
    return { lookup, register, release, interrupt };
};
/** Reference through which the runtime provides the current instance's
 *  interrupt registry to Command Effects. A Reference has a default value, so
 *  reading it never adds a service requirement; the default is a shared
 *  registry for Effects run outside a runtime (unit tests). Internal to the
 *  runtime. */
export const __CurrentRegistry = Context.Reference('foldkit/Command/Interruptible/CurrentRegistry', { defaultValue: __makeRegistry });
// NOTE: registration and its cleanup must attach as one atomic step, the
// same guarantee `Effect.acquireRelease` gives, built by hand here. The
// whole region is uninterruptible except the Command's own Effect, which
// `restore` makes interruptible again. If an interrupt could land after
// `register` but before `ensuring` attached, the fiber would die without
// ever removing itself from the registry, and every later Interrupt would
// report `Interrupted` against that dead entry forever.
export const __registerKeyWhileRunning = (key, effect) => Effect.withFiber(fiber => Effect.gen(function* () {
    const registry = yield* __CurrentRegistry;
    return yield* Effect.uninterruptibleMask(restore => Effect.suspend(() => {
        registry.register(key, fiber);
        return restore(effect).pipe(Effect.ensuring(Effect.sync(() => registry.release(key, fiber))));
    }));
}));
const makeInterruptEffect = (key, toMessage) => Effect.gen(function* () {
    const registry = yield* __CurrentRegistry;
    const outcome = yield* registry.interrupt(key);
    return toMessage(outcome);
});
/** @internal Builds the `Interrupt` constructor for an interruptible definition
 *  whose key is the Command name. Internal to the Command module. */
export const __makeInterruptDefinitionNoArgs = (name, key) => {
    const interruptName = `${name}.Interrupt`;
    const definition = (toMessage) => ({
        name: interruptName,
        interruptsKey: key,
        effect: makeInterruptEffect(key, toMessage),
        messageMappers: [],
    });
    brandAsDefinition(definition, interruptName);
    return definition;
};
/** @internal Builds the `Interrupt` constructor for an interruptible definition
 *  whose key is derived from its args. Internal to the Command module. */
export const __makeInterruptDefinitionWithArgs = (name, toFullKey) => {
    const interruptName = `${name}.Interrupt`;
    const definition = (keyArgs, toMessage) => {
        const key = toFullKey(keyArgs);
        return {
            name: interruptName,
            args: keyArgs,
            interruptsKey: key,
            effect: makeInterruptEffect(key, toMessage),
            messageMappers: [],
        };
    };
    brandAsDefinition(definition, interruptName);
    return definition;
};
