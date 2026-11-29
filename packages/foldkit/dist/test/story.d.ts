import type { AnyCommand, AnyCommandInstance, CommandMatcher, ResolvableCommandDefinition, ResolvableCommandMatcher, Resolver } from './internal.js';
export type { AnyCommand, CommandMatcher, Resolver };
/** An immutable test simulation of a Foldkit program. */
export type StorySimulation<Model, Message, OutMessage = undefined> = Readonly<{
    /** @internal Carries the Message type through the step chain. */
    _phantomMessage?: Message;
    model: Model;
    commands: ReadonlyArray<AnyCommand>;
    outMessage: OutMessage | undefined;
}>;
/** A callable step that sets the initial Model. Carries phantom type for compile-time validation. */
export type GivenStep<Model> = Readonly<{
    _phantomModel: Model;
}> & (<M, Message, OutMessage = undefined>(simulation: StorySimulation<M, Message, OutMessage>) => StorySimulation<M, Message, OutMessage>);
/** A model-assertion step produced by {@link model}. */
export type ModelStep<Model> = Readonly<{
    readonly _tag: 'ModelStep';
    readonly assert: (model: Model) => void;
}>;
/** A typed Message-dispatch step produced by {@link message}. */
export type MessageStep<Message> = Readonly<{
    _tag: 'MessageStep';
    message: Message;
}>;
/** A typed OutMessage assertion step produced by {@link expectOutMessage}. */
export type OutMessageStep<OutMessage> = Readonly<{
    _tag: 'OutMessageStep';
    expected: OutMessage;
}>;
/** A grouped sequence of Story steps produced by {@link steps}. */
export type StoryStepsStep<GivenModel, ModelAssertion, Message, OutMessage> = Readonly<{
    _tag: 'StoryStepsStep';
    /** @internal Carries the produced Model type through a reusable step group. */
    _phantomGivenModel?: GivenModel;
    /** @internal Carries Model assertion types through a reusable step group. */
    _phantomModelAssertion?: ModelAssertion;
    /** @internal Carries the Message type through a reusable step group. */
    _phantomMessage?: Message;
    /** @internal Carries the OutMessage type through a reusable step group. */
    _phantomOutMessage?: OutMessage;
    steps: ReadonlyArray<StoryStep<any, any, any>>;
}>;
/** A single step in a story: a {@link GivenStep}, {@link ModelStep},
 *  {@link MessageStep}, {@link OutMessageStep}, {@link StoryStepsStep}, or
 *  simulation transform. */
export type StoryStep<Model, Message = unknown, OutMessage = unknown> = GivenStep<NoInfer<Model>> | ModelStep<NoInfer<Model>> | MessageStep<NoInfer<Message>> | OutMessageStep<NoInfer<OutMessage>> | StoryStepsStep<NoInfer<Model>, (model: NoInfer<Model>) => void, NoInfer<Message>, NoInfer<OutMessage>> | ((simulation: StorySimulation<any, any, any>) => StorySimulation<any, any, any>);
/** Sets the initial Model for a test story. */
export declare const given: <Model>(model: Model) => GivenStep<Model>;
/** Sends a Message through update. Commands stay pending until resolve or
 *  resolveAll. */
export declare const message: <Message>(message_: Message) => MessageStep<Message>;
/** Resolves listed Commands with their result Messages, cascading through any
 *  Commands the result produces. Each entry is consumed by exactly one
 *  matching dispatch in declaration order, so
 *  `[Def, m1], [Def, m2], [Def, m3]` reads as a sequence of three responses.
 *  For N identical responses, compose with
 *  `Array.makeBy(n, () => [Def, message])`. Resolvers carry across
 *  `resolveAll` calls: unused entries can match later dispatches, and a new
 *  entry replaces any leftover resolvers sharing its Definition or Instance
 *  shape (latest wins). */
declare const resolveAllCommands: <Matchers extends ReadonlyArray<ResolvableCommandMatcher>>(...resolvers: { [K in keyof Matchers]: Resolver<Matchers[K]>; }) => <Model, Message, OutMessage = undefined>(simulation: StorySimulation<Model, Message, OutMessage>) => StorySimulation<Model, Message, OutMessage>;
/** Resolves listed Commands with their result Messages, cascading through any
 *  Commands the results produce. Every resolver must match one dispatch in
 *  this call, and no actual Commands may remain unresolved. Supplied resolvers
 *  do not carry forward. */
declare const resolveAllExactCommands: <Matchers extends ReadonlyArray<ResolvableCommandMatcher>>(...resolvers: { [K in keyof Matchers]: Resolver<Matchers[K]>; }) => <Model, Message, OutMessage = undefined>(simulation: StorySimulation<Model, Message, OutMessage>) => StorySimulation<Model, Message, OutMessage>;
/** Runs an assertion function against the current Model. */
export declare const model: <Model>(f: (model: Model) => void) => ModelStep<Model>;
/** Groups Story steps so a reusable setup can remain type-safe without
 *  erasing its Message or OutMessage types through function composition. */
export declare const steps: <Steps extends ReadonlyArray<StoryStep<any, any, any>>>(...storySteps: Steps) => StoryStepsStep<Steps[number] extends infer Step ? Step extends GivenStep<infer Model> ? Model : Step extends StoryStepsStep<infer Model, any, any, any> ? Model : never : never, Steps[number] extends infer Step ? Step extends ModelStep<infer Model> ? (model: Model) => void : Step extends StoryStepsStep<any, infer ModelAssertion, any, any> ? ModelAssertion : never : never, Steps[number] extends infer Step ? Step extends MessageStep<infer Message> ? Message : Step extends StoryStepsStep<any, any, infer Message, any> ? Message : never : never, Steps[number] extends infer Step ? Step extends OutMessageStep<infer OutMessage> ? OutMessage : Step extends StoryStepsStep<any, any, any, infer OutMessage> ? OutMessage : never : never>;
/** Asserts that every given matcher matches a pending Command. Definition
 *  matchers match by name only; Instance matchers match by name + args. */
declare const expectHasCommandsStep: (...matchers: ReadonlyArray<CommandMatcher>) => <Model, Message, OutMessage = undefined>(simulation: StorySimulation<Model, Message, OutMessage>) => StorySimulation<Model, Message, OutMessage>;
/** Asserts that the pending Commands match the given matchers exactly
 *  (order-independent). Definition matchers compare by name; Instance
 *  matchers compare by name + args. Each matcher must consume exactly one
 *  pending Command. */
declare const expectExactCommandsStep: (...matchers: ReadonlyArray<CommandMatcher>) => <Model, Message, OutMessage = undefined>(simulation: StorySimulation<Model, Message, OutMessage>) => StorySimulation<Model, Message, OutMessage>;
/** Asserts that there are no pending Commands. */
declare const expectNoCommandsStep: () => <Model, Message, OutMessage = undefined>(simulation: StorySimulation<Model, Message, OutMessage>) => StorySimulation<Model, Message, OutMessage>;
/** Steps that operate on the pending Commands of a story simulation.
 *  Destructure as `const { Command } = Story` for concise call sites. */
export declare const Command: {
    /** Resolves a specific pending Command with the given result Message. */
    readonly resolve: {
        <Name extends string, ResultMessage>(definition: ResolvableCommandDefinition<Name, ResultMessage>, resultMessage: ResultMessage): <Model, Message, OutMessage = undefined>(simulation: StorySimulation<Model, Message, OutMessage>) => StorySimulation<Model, Message, OutMessage>;
        <ResultMessage>(instance: AnyCommandInstance<ResultMessage>, resultMessage: ResultMessage): <Model, Message, OutMessage = undefined>(simulation: StorySimulation<Model, Message, OutMessage>) => StorySimulation<Model, Message, OutMessage>;
    };
    /** Resolves listed Commands with their result Messages, cascading through any
     *  Commands the result produces. Each entry resolves exactly one matching
     *  dispatch in declaration order; compose with `Array.makeBy` for N
     *  identical responses. Resolvers carry across calls; a new entry replaces
     *  any leftovers sharing its Definition or Instance shape (latest wins). */
    readonly resolveAll: typeof resolveAllCommands;
    /** Resolves listed Commands and throws unless every resolver matches one
     *  dispatch and no actual Commands remain unresolved. Entries apply only to
     *  this call and never carry forward. */
    readonly resolveAllExact: typeof resolveAllExactCommands;
    /** Asserts that every given Command is among the pending Commands. */
    readonly expectHas: typeof expectHasCommandsStep;
    /** Asserts that the pending Commands match the given definitions exactly (order-independent). */
    readonly expectExact: typeof expectExactCommandsStep;
    /** Asserts that there are no pending Commands. */
    readonly expectNone: typeof expectNoCommandsStep;
};
/** Asserts by structural equality that update emitted the expected OutMessage,
 *  so callers can pass a freshly constructed expected value. */
export declare const expectOutMessage: <OutMessage>(expected: OutMessage) => OutMessageStep<OutMessage>;
/** Asserts that update emitted no OutMessage. */
export declare const expectNoOutMessage: () => <Model, Message, OutMessage>(simulation: StorySimulation<Model, Message, OutMessage>) => StorySimulation<Model, Message, OutMessage>;
/** Executes a test story. Throws if any Commands remain unresolved. */
export declare const story: {
    <Model, Message, OutMessage = never>(updateFn: (model: Model, message: Message) => Readonly<{
        model: Model;
        commands?: ReadonlyArray<AnyCommand>;
        outMessage?: OutMessage;
    }>, ...steps: ReadonlyArray<StoryStep<NoInfer<Model>, NoInfer<Message>, NoInfer<OutMessage>>>): void;
    <Model, Message>(updateFn: (model: Model, message: Message) => Readonly<{
        model: Model;
        commands?: ReadonlyArray<AnyCommand>;
        outMessage?: never;
    }>, ...steps: ReadonlyArray<StoryStep<NoInfer<Model>, NoInfer<Message>, undefined>>): void;
};
//# sourceMappingURL=story.d.ts.map