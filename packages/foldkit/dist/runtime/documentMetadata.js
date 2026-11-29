import { Array } from 'effect';
import { textDirectionToAttribute } from '../html/index.js';
const CANONICAL_ELEMENT = {
    field: 'canonical',
    tagName: 'link',
    identityAttribute: 'rel',
    identityValue: 'canonical',
    valueAttribute: 'href',
};
const OG_URL_ELEMENT = {
    field: 'ogUrl',
    tagName: 'meta',
    identityAttribute: 'property',
    identityValue: 'og:url',
    valueAttribute: 'content',
};
const documentMetadataStates = new WeakMap();
const observeDocumentMetadataMutations = (observer) => {
    const observedHead = document.head;
    observer.observe(observedHead, {
        attributes: true,
        attributeFilter: ['rel', 'href', 'property', 'content'],
        childList: true,
        characterData: true,
        subtree: true,
    });
    observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['lang', 'dir'],
    });
    return observedHead;
};
const getOrCreateDocumentMetadataState = () => {
    const existingState = documentMetadataStates.get(document);
    if (existingState !== undefined) {
        return existingState;
    }
    const invalidation = { isInvalidated: true };
    const observer = new MutationObserver(() => {
        invalidation.isInvalidated = true;
    });
    const metadataState = {
        elements: {},
        observer,
        invalidation,
        observedHead: observeDocumentMetadataMutations(observer),
    };
    documentMetadataStates.set(document, metadataState);
    return metadataState;
};
const findOrCreateHeadElement = (metadataState, descriptor) => {
    const { elements } = metadataState;
    const owned = elements[descriptor.field];
    if (owned !== undefined && owned.element.parentNode === document.head) {
        return owned.element;
    }
    const found = document.head.querySelector(`${descriptor.tagName}[${descriptor.identityAttribute}="${descriptor.identityValue}"]`);
    if (found !== null) {
        elements[descriptor.field] = {
            _tag: 'Found',
            element: found,
            servedValue: found.getAttribute(descriptor.valueAttribute) ?? undefined,
        };
        return found;
    }
    const created = document.head.appendChild(document.createElement(descriptor.tagName));
    elements[descriptor.field] = { _tag: 'Created', element: created };
    return created;
};
const restoreOwnedElement = (metadataState, descriptor) => {
    const owned = metadataState.elements[descriptor.field];
    // NOTE: If another script removes a tracked element, an omitted field must
    // not recreate the element just to restore its earlier value.
    if (owned === undefined || owned.element.parentNode !== document.head) {
        return;
    }
    if (owned._tag === 'Created') {
        owned.element.remove();
        return;
    }
    const { valueAttribute } = descriptor;
    if (owned.servedValue === undefined) {
        owned.element.removeAttribute(valueAttribute);
        return;
    }
    if (owned.element.getAttribute(valueAttribute) !== owned.servedValue) {
        owned.element.setAttribute(valueAttribute, owned.servedValue);
    }
};
const syncHeadElement = (metadataState, descriptor, value) => {
    if (value === undefined) {
        restoreOwnedElement(metadataState, descriptor);
        delete metadataState.elements[descriptor.field];
        return;
    }
    const element = findOrCreateHeadElement(metadataState, descriptor);
    if (element.getAttribute(descriptor.identityAttribute) !==
        descriptor.identityValue) {
        element.setAttribute(descriptor.identityAttribute, descriptor.identityValue);
    }
    if (element.getAttribute(descriptor.valueAttribute) !== value) {
        element.setAttribute(descriptor.valueAttribute, value);
    }
};
const rebindDocumentMetadataObserverToCurrentHead = (metadataState) => {
    // NOTE: a MutationObserver remains attached to a detached head after
    // document.head is replaced. Rebind it and invalidate the metadata snapshot
    // before the next unchanged guard.
    metadataState.observer.disconnect();
    metadataState.observedHead = observeDocumentMetadataMutations(metadataState.observer);
    metadataState.invalidation.isInvalidated = true;
};
const reconcileDocumentMetadata = (metadataState, nextMetadata) => {
    if (document.title !== nextMetadata.title) {
        document.title = nextMetadata.title;
    }
    const { documentElement } = document;
    if (nextMetadata.lang !== undefined &&
        documentElement.lang !== nextMetadata.lang) {
        documentElement.lang = nextMetadata.lang;
    }
    if (nextMetadata.dirAttribute !== undefined &&
        documentElement.dir !== nextMetadata.dirAttribute) {
        documentElement.dir = nextMetadata.dirAttribute;
    }
    syncHeadElement(metadataState, CANONICAL_ELEMENT, nextMetadata.canonical);
    syncHeadElement(metadataState, OG_URL_ELEMENT, nextMetadata.ogUrl);
    metadataState.lastApplied = nextMetadata;
    metadataState.invalidation.isInvalidated = false;
    // NOTE: clear the records produced by Foldkit's own writes before the
    // observer callback runs. Otherwise the next unchanged render would be
    // marked dirty and repeat every DOM read this cache is meant to avoid.
    metadataState.observer.takeRecords();
};
export const applyDocumentMetadata = (nextDocument, mountedRoot) => {
    if (!mountedRoot || !document.body.contains(mountedRoot)) {
        return;
    }
    const metadataState = getOrCreateDocumentMetadataState();
    if (metadataState.observedHead !== document.head) {
        rebindDocumentMetadataObserverToCurrentHead(metadataState);
    }
    const ogUrl = nextDocument.ogUrl ?? nextDocument.canonical;
    const dirAttribute = nextDocument.dir === undefined
        ? undefined
        : textDirectionToAttribute(nextDocument.dir);
    // NOTE: MutationObserver callbacks are asynchronous. Consume queued records
    // synchronously before trusting the unchanged fast path.
    if (Array.isArrayNonEmpty(metadataState.observer.takeRecords())) {
        metadataState.invalidation.isInvalidated = true;
    }
    const lastApplied = metadataState.lastApplied;
    const isAppliedMetadataCurrent = !metadataState.invalidation.isInvalidated &&
        lastApplied !== undefined &&
        lastApplied.title === nextDocument.title &&
        lastApplied.lang === nextDocument.lang &&
        lastApplied.dirAttribute === dirAttribute &&
        lastApplied.canonical === nextDocument.canonical &&
        lastApplied.ogUrl === ogUrl;
    if (isAppliedMetadataCurrent) {
        return;
    }
    reconcileDocumentMetadata(metadataState, {
        title: nextDocument.title,
        lang: nextDocument.lang,
        dirAttribute,
        canonical: nextDocument.canonical,
        ogUrl,
    });
};
