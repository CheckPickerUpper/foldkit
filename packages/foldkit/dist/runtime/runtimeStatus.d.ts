/**
 * The three flags that gate Message processing and rendering. The boot
 * closure creates one per runtime and shares it with the units it builds,
 * so the unit that sets a flag and the units that read it see one value.
 * A plain mutable object rather than a Ref, because every reader and
 * writer runs synchronously on the main thread.
 */
export type RuntimeStatus = {
    isRuntimeDisposed: boolean;
    isRenderingFrame: boolean;
    isCrashed: boolean;
};
/** A fresh status: not disposed, not crashed, and no frame on the stack. */
export declare const makeRuntimeStatus: () => RuntimeStatus;
//# sourceMappingURL=runtimeStatus.d.ts.map