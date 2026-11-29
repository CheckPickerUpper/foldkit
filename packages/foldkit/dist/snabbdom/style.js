/* eslint-disable @typescript-eslint/consistent-type-assertions */
import { htmlAttributeValue, serializedStylePropertyName, } from '../domReflection.js';
import { VNodeDataMask } from './vnode.js';
// Binding `requestAnimationFrame` like this fixes a bug in IE/Edge. See #360 and #409.
const raf = typeof window !== 'undefined' &&
    typeof window.requestAnimationFrame === 'function'
    ? window.requestAnimationFrame.bind(window)
    : setTimeout;
const nextFrame = function (fn) {
    raf(function () {
        raf(fn);
    });
};
let reflowForced = false;
function setStyle(style, propertyName, value) {
    style.setProperty(serializedStylePropertyName(propertyName), String(value));
}
function removeStyle(style, propertyName) {
    style.removeProperty(serializedStylePropertyName(propertyName));
}
function setNextFrame(style, propertyName, value) {
    nextFrame(function () {
        setStyle(style, propertyName, value);
    });
}
function createStyle(_oldVnode, vnode) {
    const element = vnode.elm;
    const style = vnode.data.style;
    if (!style) {
        return;
    }
    for (const name of Object.keys(style)) {
        if (name !== 'delayed' && name !== 'destroy' && name !== 'remove') {
            setStyle(element.style, name, style[name]);
        }
    }
    const delayed = Object.hasOwn(style, 'delayed') ? style.delayed : undefined;
    if (typeof delayed === 'object' && delayed !== null) {
        for (const name of Object.keys(delayed)) {
            setNextFrame(element.style, name, delayed[name]);
        }
    }
}
function updateStyle(oldVnode, vnode) {
    let cur;
    let name;
    const elm = vnode.elm;
    let oldStyle = oldVnode.data.style;
    let style = vnode.data.style;
    if (!oldStyle && !style)
        return;
    if (oldStyle === style)
        return;
    if (style === undefined &&
        htmlAttributeValue(vnode.data.attrs, 'style') !== undefined) {
        return;
    }
    oldStyle = oldStyle || {};
    style = style || {};
    const oldHasDel = Object.hasOwn(oldStyle, 'delayed');
    for (name of Object.keys(oldStyle)) {
        if (name !== 'delayed' &&
            name !== 'destroy' &&
            name !== 'remove' &&
            !Object.hasOwn(style, name)) {
            removeStyle(elm.style, name);
        }
    }
    for (name of Object.keys(style)) {
        cur = style[name];
        if (name === 'delayed' &&
            typeof style.delayed === 'object' &&
            style.delayed !== null) {
            for (const name2 of Object.keys(style.delayed)) {
                cur = style.delayed[name2];
                if (!oldHasDel || cur !== oldStyle.delayed[name2]) {
                    setNextFrame(elm.style, name2, cur);
                }
            }
        }
        else if (name !== 'destroy' &&
            name !== 'remove' &&
            cur !== oldStyle[name]) {
            setStyle(elm.style, name, cur);
        }
    }
}
function applyDestroyStyle(vnode) {
    let style;
    let name;
    const elm = vnode.elm;
    const s = vnode.data.style;
    if (!s || !Object.hasOwn(s, 'destroy') || !(style = s['destroy']))
        return;
    for (name of Object.keys(style)) {
        setStyle(elm.style, name, style[name]);
    }
}
function applyRemoveStyle(vnode, rm) {
    const s = vnode.data.style;
    if (!s || !Object.hasOwn(s, 'remove') || !s.remove) {
        rm();
        return;
    }
    if (!reflowForced) {
        // eslint-disable-next-line @typescript-eslint/no-unused-expressions
        ;
        vnode.elm.offsetLeft;
        reflowForced = true;
    }
    let name;
    const elm = vnode.elm;
    let i = 0;
    const style = s.remove;
    let amount = 0;
    const applied = [];
    for (name of Object.keys(style)) {
        const propertyName = serializedStylePropertyName(name);
        applied.push(propertyName);
        setStyle(elm.style, name, style[name]);
    }
    const compStyle = getComputedStyle(elm);
    const props = compStyle['transition-property'].split(', ');
    for (; i < props.length; ++i) {
        if (applied.indexOf(props[i]) !== -1)
            amount++;
    }
    ;
    elm.addEventListener('transitionend', function (ev) {
        if (ev.target === elm)
            --amount;
        if (amount === 0)
            rm();
    });
}
function forceReflow() {
    reflowForced = false;
}
export const styleModule = {
    dataMask: VNodeDataMask.Style,
    pre: forceReflow,
    create: createStyle,
    update: updateStyle,
    destroy: applyDestroyStyle,
    remove: applyRemoveStyle,
};
