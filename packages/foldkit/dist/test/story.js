import { Array, Equal, Predicate, pipe } from 'effect';
import { assertAllCommandsResolved, assertExactCommands, assertHasCommands, assertNoUnresolvedCommands, assertResolveUnambiguous, assertZeroCommands, formatCommand, formatMatcher, resolveAllExactInternal, resolveAllInternal, resolveByMatcher, } from './internal.js';
const toInternal = (simulation) => 
// eslint-disable-next-line @typescript-eslint/consistent-type-assertions
simulation;
// STEPS
/** Sets the initial Model for a test story. */
export const given = (model) => {
    const step = (simulation) => {
        const internal = toInternal(simulation);
        // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
        return { ...internal, model };
    };
    /* eslint-disable @typescript-eslint/consistent-type-assertions */
    return Object.assign(step, {
        _phantomModel: undefined,
    });
    /* eslint-enable @typescript-eslint/consistent-type-assertions */
};
const applyMessage = (simulation, message_) => {
    const internal = toInternal(simulation);
    assertNoUnresolvedCommands(internal.commands, 'when you sent a new Message');
    const messageUpdate = internal.updateFn(internal.model, message_);
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    return {
        ...internal,
        model: messageUpdate.model,
        message: message_,
        commands: Array.appendAll(internal.commands, messageUpdate.commands ?? []),
        outMessage: messageUpdate.outMessage,
    };
};
/** Sends a Message through update. Commands stay pending until resolve or
 *  resolveAll. */
export const message = (message_) => ({
    _tag: 'MessageStep',
    message: message_,
});
/** Resolves a pending Command with the given result Message. Accepts either
 *  a Command Definition (matches by name; any pending Command of that name)
 *  or a Command instance (matches by name AND args; strict). */
const resolveCommand = (matcher, resultMessage) => (simulation) => {
    const internal = toInternal(simulation);
    assertResolveUnambiguous(internal.commands, matcher);
    const next = resolveByMatcher(internal, matcher, resultMessage);
    if (Predicate.isUndefined(next)) {
        const pending = Array.match(internal.commands, {
            onEmpty: () => '    (none)',
            onNonEmpty: nonEmpty => pipe(nonEmpty, Array.map(command => `    ${formatCommand(command)}`), Array.join('\n')),
        });
        throw new Error(`I tried to resolve "${formatMatcher(matcher)}" but no matching pending Command was found.\n\n` +
            `Pending Commands:\n${pending}\n\n` +
            'Make sure the previous Message produced this Command.');
    }
    return next;
};
/** Resolves listed Commands with their result Messages, cascading through any
 *  Commands the result produces. Each entry is consumed by exactly one
 *  matching dispatch in declaration order, so
 *  `[Def, m1], [Def, m2], [Def, m3]` reads as a sequence of three responses.
 *  For N identical responses, compose with
 *  `Array.makeBy(n, () => [Def, message])`. Resolvers carry across
 *  `resolveAll` calls: unused entries can match later dispatches, and a new
 *  entry replaces any leftover resolvers sharing its Definition or Instance
 *  shape (latest wins). */
const resolveAllCommands = (...resolvers) => (simulation) => 
// eslint-disable-next-line @typescript-eslint/consistent-type-assertions
resolveAllInternal(toInternal(simulation), resolvers);
/** Resolves listed Commands with their result Messages, cascading through any
 *  Commands the results produce. Every resolver must match one dispatch in
 *  this call, and no actual Commands may remain unresolved. Supplied resolvers
 *  do not carry forward. */
const resolveAllExactCommands = (...resolvers) => (simulation) => resolveAllExactInternal(toInternal(simulation), resolvers);
/** Runs an assertion function against the current Model. */
export const model = (f) => ({
    _tag: 'ModelStep',
    assert: f,
});
/** Groups Story steps so a reusable setup can remain type-safe without
 *  erasing its Message or OutMessage types through function composition. */
export const steps = (...storySteps) => ({
    _tag: 'StoryStepsStep',
    steps: storySteps,
});
/** Asserts that every given matcher matches a pending Command. Definition
 *  matchers match by name only; Instance matchers match by name + args. */
const expectHasCommandsStep = (...matchers) => (simulation) => {
    assertHasCommands(toInternal(simulation).commands, matchers);
    return simulation;
};
/** Asserts that the pending Commands match the given matchers exactly
 *  (order-independent). Definition matchers compare by name; Instance
 *  matchers compare by name + args. Each matcher must consume exactly one
 *  pending Command. */
const expectExactCommandsStep = (...matchers) => (simulation) => {
    assertExactCommands(toInternal(simulation).commands, matchers);
    return simulation;
};
/** Asserts that there are no pending Commands. */
const expectNoCommandsStep = () => (simulation) => {
    assertZeroCommands(toInternal(simulation).commands);
    return simulation;
};
/** Steps that operate on the pending Commands of a story simulation.
 *  Destructure as `const { Command } = Story` for concise call sites. */
export const Command = {
    /** Resolves a specific pending Command with the given result Message. */
    resolve: resolveCommand,
    /** Resolves listed Commands with their result Messages, cascading through any
     *  Commands the result produces. Each entry resolves exactly one matching
     *  dispatch in declaration order; compose with `Array.makeBy` for N
     *  identical responses. Resolvers carry across calls; a new entry replaces
     *  any leftovers sharing its Definition or Instance shape (latest wins). */
    resolveAll: resolveAllCommands,
    /** Resolves listed Commands and throws unless every resolver matches one
     *  dispatch and no actual Commands remain unresolved. Entries apply only to
     *  this call and never carry forward. */
    resolveAllExact: resolveAllExactCommands,
    /** Asserts that every given Command is among the pending Commands. */
    expectHas: expectHasCommandsStep,
    /** Asserts that the pending Commands match the given definitions exactly (order-independent). */
    expectExact: expectExactCommandsStep,
    /** Asserts that there are no pending Commands. */
    expectNone: expectNoCommandsStep,
};
const assertOutMessage = (simulation, expected) => {
    const internal = toInternal(simulation);
    const outMessage = internal.outMessage;
    if (outMessage === undefined || !Equal.equals(outMessage, expected)) {
        throw new Error(`Expected OutMessage:\n\n    ${JSON.stringify(expected)}\n\nBut got:\n\n    ${JSON.stringify(outMessage)}`);
    }
};
/** Asserts by structural equality that update emitted the expected OutMessage,
 *  so callers can pass a freshly constructed expected value. */
export const expectOutMessage = (expected) => ({
    _tag: 'OutMessageStep',
    expected,
});
/** Asserts that update emitted no OutMessage. */
export const expectNoOutMessage = () => (simulation) => {
    const internal = toInternal(simulation);
    const outMessage = internal.outMessage;
    if (!Predicate.isUndefined(outMessage)) {
        throw new Error(`Expected no OutMessage but got:\n\n    ${JSON.stringify(outMessage)}`);
    }
    return simulation;
};
// STORY
const applyStoryStep = (current, step) => {
    if (Predicate.isTagged(step, 'ModelStep')) {
        step.assert(toInternal(current).model);
        return current;
    }
    if (Predicate.isTagged(step, 'MessageStep')) {
        return applyMessage(current, step.message);
    }
    if (Predicate.isTagged(step, 'OutMessageStep')) {
        assertOutMessage(current, step.expected);
        return current;
    }
    if (Predicate.isTagged(step, 'StoryStepsStep')) {
        return Array.reduce(step.steps, current, applyStoryStep);
    }
    if (Predicate.isFunction(step)) {
        return step(current);
    }
    return current;
};
/** Executes a test story. Throws if any Commands remain unresolved. */
export const story = (updateFn, ...steps) => {
    /* eslint-disable @typescript-eslint/consistent-type-assertions */
    const seed = {
        model: undefined,
        message: undefined,
        commands: Array.empty(),
        outMessage: undefined,
        updateFn,
        resolvers: [],
    };
    const result = Array.reduce(steps, seed, applyStoryStep);
    /* eslint-enable @typescript-eslint/consistent-type-assertions */
    const internal = toInternal(result);
    assertAllCommandsResolved(internal.commands);
};
