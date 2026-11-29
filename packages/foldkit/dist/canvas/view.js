import { Array, Predicate, Record, String, pipe } from 'effect';
import { __requireDispatch, } from '../html/index.js';
import { h } from '../snabbdom/index.js';
import { paintScene } from './paint.js';
/**
 * Per-element 2D context cache. Keyed by the live `<canvas>` element so the
 * postpatch hook reads the same context the insert hook captured. `WeakMap`
 * lets the entry be reclaimed if the element is removed.
 */
const contextStore = new WeakMap();
const toCanvasPoint = (canvas, event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width === 0 ? 1 : canvas.width / rect.width;
    const scaleY = rect.height === 0 ? 1 : canvas.height / rect.height;
    return {
        x: (event.clientX - rect.left) * scaleX,
        y: (event.clientY - rect.top) * scaleY,
    };
};
const classesFromClassName = (className) => pipe(className, String.split(/\s+/), Array.filter(String.isNonEmpty), Record.fromIterableWith(name => [name, true]));
/**
 * A virtual DOM `<canvas>` element backed by a declarative scene description.
 * The insert hook captures the 2D context and paints the initial scene; the
 * postpatch hook re-paints on every render. The canvas is a pure function of
 * `shapes`. Same shapes produce the same pixels.
 *
 * The trailing `h` fixes `Message` to the calling view's frame; the pointer
 * handlers dispatch through that frame at fire time, so passing the builder
 * that built the surrounding view is what makes the handler types truthful.
 *
 * @example
 * ```typescript
 * Canvas.view(
 *   {
 *     width: 400,
 *     height: 300,
 *     shapes: [
 *       Canvas.Rect({ x: 0, y: 0, width: 400, height: 300, fill: '#000' }),
 *       Canvas.Circle({ x: 200, y: 150, radius: 50, fill: '#f0a' }),
 *     ],
 *     onPointerDown: ({ x, y }) => ClickedCanvas({ x, y }),
 *   },
 *   h,
 * )
 * ```
 */
export const view = (config, _h) => {
    const dispatchSync = __requireDispatch();
    const { width, height, shapes, className, onPointerDown, onPointerMove, onPointerUp, } = config;
    const pointerListener = (toMessage) => (event) => {
        const target = event.currentTarget;
        if (target instanceof HTMLCanvasElement) {
            dispatchSync(toMessage(toCanvasPoint(target, event)));
        }
    };
    const listeners = {
        ...(onPointerDown !== undefined && {
            pointerdown: pointerListener(onPointerDown),
        }),
        ...(onPointerMove !== undefined && {
            pointermove: pointerListener(onPointerMove),
        }),
        ...(onPointerUp !== undefined && {
            pointerup: pointerListener(onPointerUp),
        }),
    };
    const data = {
        props: { width, height },
        on: listeners,
        ...(className !== undefined && {
            class: classesFromClassName(className),
        }),
        hook: {
            insert: vnode => {
                if (!(vnode.elm instanceof HTMLCanvasElement)) {
                    return;
                }
                const canvas = vnode.elm;
                const context = canvas.getContext('2d');
                if (Predicate.isNull(context)) {
                    return;
                }
                contextStore.set(canvas, context);
                paintScene(context, width, height, shapes);
            },
            postpatch: (_oldVnode, vnode) => {
                if (!(vnode.elm instanceof HTMLCanvasElement)) {
                    return;
                }
                const context = contextStore.get(vnode.elm);
                if (context === undefined) {
                    return;
                }
                paintScene(context, width, height, shapes);
            },
            destroy: vnode => {
                if (vnode.elm instanceof HTMLCanvasElement) {
                    contextStore.delete(vnode.elm);
                }
            },
        },
    };
    return h('canvas', data);
};
