/** A fresh status: not disposed, not crashed, and no frame on the stack. */
export const makeRuntimeStatus = () => ({
    isRuntimeDisposed: false,
    isRenderingFrame: false,
    isCrashed: false,
});
