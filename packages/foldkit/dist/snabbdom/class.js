/* eslint-disable @typescript-eslint/consistent-type-assertions */
import { parsedAttributeName } from '../domReflection.js';
import { VNodeDataMask } from './vnode.js';
const absentRawClassAttribute = { _tag: 'Absent' };
const ASCII_WHITESPACE = /[\t\n\f\r ]+/;
const rawClassAttributeFor = (vnode, namespace) => {
    const attrs = vnode.data.attrs;
    if (attrs === undefined) {
        return absentRawClassAttribute;
    }
    let attribute = absentRawClassAttribute;
    for (const name of Object.keys(attrs)) {
        if (parsedAttributeName(namespace, name) === 'class') {
            attribute = { _tag: 'Present', value: attrs[name] };
        }
    }
    return attribute;
};
const rawClassAttributesAgree = (previous, next) => {
    if (previous._tag === 'Absent') {
        return next._tag === 'Absent';
    }
    return next._tag === 'Present' && previous.value === next.value;
};
const rawClassNamesFor = (attribute) => {
    const names = new Set();
    if (attribute._tag === 'Absent' || typeof attribute.value === 'boolean') {
        return names;
    }
    for (const name of String(attribute.value).split(ASCII_WHITESPACE)) {
        if (name !== '') {
            names.add(name);
        }
    }
    return names;
};
function updateClass(oldVnode, vnode) {
    let cur;
    let name;
    const elm = vnode.elm;
    let oldClass = oldVnode.data.class;
    let klass = vnode.data.class;
    const oldAttrs = oldVnode.data.attrs;
    const attrs = vnode.data.attrs;
    if (!oldClass && !klass)
        return;
    if (oldClass === klass && oldAttrs === attrs)
        return;
    const previousRawClass = rawClassAttributeFor(oldVnode, elm.namespaceURI);
    const nextRawClass = rawClassAttributeFor(vnode, elm.namespaceURI);
    if (oldClass === klass &&
        rawClassAttributesAgree(previousRawClass, nextRawClass)) {
        return;
    }
    oldClass = oldClass || {};
    klass = klass || {};
    if (oldClass === klass) {
        for (name in klass) {
            if (klass[name] && !elm.classList.contains(name)) {
                elm.classList.add(name);
            }
        }
        return;
    }
    const nextRawClassNames = rawClassNamesFor(nextRawClass);
    for (name in oldClass) {
        if (oldClass[name] &&
            klass[name] !== true &&
            !nextRawClassNames.has(name)) {
            elm.classList.remove(name);
        }
    }
    for (name in klass) {
        cur = klass[name];
        if (cur && !elm.classList.contains(name)) {
            elm.classList.add(name);
        }
        else if (cur !== oldClass[name] && !nextRawClassNames.has(name)) {
            elm.classList.remove(name);
        }
    }
}
export const classModule = {
    dataMask: VNodeDataMask.Class,
    create: updateClass,
    update: updateClass,
};
