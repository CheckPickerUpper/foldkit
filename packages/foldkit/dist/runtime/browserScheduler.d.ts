import { Effect, Scheduler } from 'effect';
/** @internal The microtask scheduler used by Foldkit's browser entry points. */
export declare const browserScheduler: Scheduler.MixedScheduler;
export declare const provideBrowserScheduler: <A, E, R>(effect: Effect.Effect<A, E, R>) => Effect.Effect<A, E, R>;
//# sourceMappingURL=browserScheduler.d.ts.map