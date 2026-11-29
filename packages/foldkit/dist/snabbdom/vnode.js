export const vnodeDataMaskKey = Symbol('foldkit/vnode-data-mask');
export const VNodeDataMask = {
    Attrs: 1,
    Class: 2,
    Dataset: 4,
    On: 8,
    Props: 16,
    Style: 32,
    OnUnmount: 64,
};
export function vnode(sel, data, children, text, elm) {
    const key = data === undefined ? undefined : data.key;
    return { sel, data, children, text, elm, key };
}
