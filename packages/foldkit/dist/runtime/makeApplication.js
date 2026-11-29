import { Option, Predicate, Schema } from 'effect';
import { fromString as urlFromString } from '../url/index.js';
import { containRefusedPage, findDocumentHydration, hasServerRenderedMarkup, } from './hydrationHandoff.js';
import { makeRuntime, } from './runtime.js';
export function makeApplication(config) {
    const { container } = config;
    const hasRouting = 'routing' in config;
    const hasFlags = 'Flags' in config;
    const hydration = findDocumentHydration(container, hasFlags);
    const resolvedContainer = hydration?.root ?? container;
    if (resolvedContainer === null) {
        // A server-rendered page whose root lost its stamp reaches exactly here:
        // template injection put the render where the placeholder was, so
        // `getElementById` finds nothing and the stamp that would have named the
        // root is gone. There is no handoff to refuse further along, and the markup
        // is as live as any other refused page, so it is contained here.
        if (hasServerRenderedMarkup(document)) {
            containRefusedPage(document);
        }
        throw new Error('[foldkit] Container is null. Make sure the element exists in the DOM ' +
            'before calling makeApplication (e.g. that your <div id="root"></div> has ' +
            'rendered, and your script runs after it). On a server-rendered page ' +
            'the runtime instead finds the root by its `data-foldkit-app` stamp.');
    }
    const currentUrl = hasRouting
        ? Option.getOrThrow(urlFromString(window.location.href))
        : undefined;
    const baseConfig = {
        kind: 'Application',
        Model: config.Model,
        update: config.update,
        view: config.view,
        manageDocument: true,
        ports: config.ports,
        ...(config.subscriptions && { subscriptions: config.subscriptions }),
        container: resolvedContainer,
        ...(hydration && { hydration }),
        ...(hasRouting && { routing: config.routing }),
        ...(config.crash && { crash: config.crash }),
        ...(Predicate.isNotUndefined(config.slow) && {
            slow: config.slow,
        }),
        ...(Predicate.isNotUndefined(config.viewTransition) && {
            viewTransition: config.viewTransition,
        }),
        ...(Predicate.isNotUndefined(config.freezeModel) && {
            freezeModel: config.freezeModel,
        }),
        ...(Predicate.isNotUndefined(config.preserveScroll) && {
            preserveScroll: config.preserveScroll,
        }),
        ...(config.resources && { resources: config.resources }),
        ...(config.managedResources && {
            managedResources: config.managedResources,
        }),
        ...(Predicate.isNotUndefined(config.devTools) && {
            devTools: config.devTools,
        }),
    };
    /* eslint-disable @typescript-eslint/consistent-type-assertions */
    if (hasFlags && hasRouting) {
        return makeRuntime({
            ...baseConfig,
            Flags: config.Flags,
            configuredFlags: Option.none(),
            isFlagsRequired: true,
            init: (flags, url) => config.init(flags, url ?? currentUrl),
        });
    }
    else if (hasRouting) {
        return makeRuntime({
            ...baseConfig,
            Flags: Schema.Void,
            configuredFlags: Option.none(),
            isFlagsRequired: false,
            init: (_flags, url) => config.init(url ?? currentUrl),
        });
    }
    else if (hasFlags) {
        return makeRuntime({
            ...baseConfig,
            Flags: config.Flags,
            configuredFlags: Option.none(),
            isFlagsRequired: true,
            init: (flags) => config.init(flags),
        });
    }
    else {
        return makeRuntime({
            ...baseConfig,
            Flags: Schema.Void,
            configuredFlags: Option.none(),
            isFlagsRequired: false,
            init: () => config.init(),
        });
    }
    /* eslint-enable @typescript-eslint/consistent-type-assertions */
}
