import { Context } from 'effect';
declare const FrameScheduler_base: Context.ServiceClass<FrameScheduler, "@foldkit/FrameScheduler", Readonly<{
    scheduleFrame: (callback: () => void) => () => void;
}>>;
/**
 * @internal Schedules the runtime's batched render frames and the frame yields
 * used by {@link afterCommit} and {@link afterPaint}.
 *
 * Read through `Effect.serviceOption`, so it is never a requirement on an
 * application Effect. When absent, the runtime and `Render` helpers use
 * {@link browserFrameScheduler}.
 */
export declare class FrameScheduler extends FrameScheduler_base {
}
/**
 * @internal Default browser frame scheduler.
 *
 * In an actively painting window, `requestAnimationFrame` fires first and
 * cancels the fallback timer so renders stay frame-aligned with zero extra
 * patches. When the document is hidden, renders coalesce on a macrotask
 * without waiting on paused animation frames. When the window reports itself
 * visible yet the compositor pauses `requestAnimationFrame` (such as an
 * occluded window), the bounded fallback timer commits the pending frame and
 * cancels the stalled frame handle.
 */
export declare const browserFrameScheduler: typeof FrameScheduler.Service;
export {};
//# sourceMappingURL=frameScheduler.d.ts.map