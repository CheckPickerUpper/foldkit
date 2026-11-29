import { Context, Effect, Option, Stream } from 'effect';
declare const AnimationFrameRuntime_base: Context.ServiceClass<AnimationFrameRuntime, "@foldkit/AnimationFrameRuntime", Readonly<{
    ticks: Stream.Stream<number>;
}>>;
/** @internal The animation-frame source provided by one browser runtime. */
export declare class AnimationFrameRuntime extends AnimationFrameRuntime_base {
}
/** @internal Emits frame deltas using the owning runtime's scheduling context,
 *  or an independent frame source when consumed outside a runtime. */
export declare const animationFrameTicks: Stream.Stream<number>;
/** @internal The frame context and Effect provider owned by one runtime. */
export type AnimationFrameContext = Readonly<{
    currentFrame: () => Option.Option<number>;
    provide: <A, E, R>(effect: Effect.Effect<A, E, R>) => Effect.Effect<A, E, R>;
}>;
/** @internal Tracks frame callbacks and their browser-scheduler microtasks
 *  without carrying frame context into another runtime or a later task. */
export declare const createAnimationFrameRuntime: () => AnimationFrameContext;
export {};
//# sourceMappingURL=animationFrame.d.ts.map