import { Option, Predicate, Schema } from 'effect';
import { makeRuntime, } from './runtime.js';
const toCrashConfig = (crash) => {
    if (Predicate.isUndefined(crash)) {
        return undefined;
    }
    const elementCrashView = crash.view;
    return {
        ...(Predicate.isNotUndefined(elementCrashView) && {
            view: (context, h) => ({
                title: '',
                body: elementCrashView(context, h),
            }),
        }),
        ...(Predicate.isNotUndefined(crash.report) && {
            report: crash.report,
        }),
    };
};
export function makeElement(config) {
    const { container } = config;
    if (container === null) {
        throw new Error('[foldkit] Container is null. Make sure the element exists in the DOM ' +
            'before calling makeElement (e.g. that your <div id="root"></div> has ' +
            'rendered, and your script runs after it).');
    }
    const hasFlags = 'Flags' in config;
    const elementView = config.view;
    const view = (model, h) => ({
        title: '',
        body: elementView(model, h),
    });
    const crash = toCrashConfig(config.crash);
    const baseConfig = {
        kind: 'Element',
        Model: config.Model,
        update: config.update,
        view,
        manageDocument: false,
        ports: config.ports,
        ...(config.subscriptions && { subscriptions: config.subscriptions }),
        container,
        ...(Predicate.isNotUndefined(crash) && { crash }),
        ...(Predicate.isNotUndefined(config.slow) && {
            slow: config.slow,
        }),
        ...(Predicate.isNotUndefined(config.viewTransition) && {
            viewTransition: config.viewTransition,
        }),
        ...(Predicate.isNotUndefined(config.freezeModel) && {
            freezeModel: config.freezeModel,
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
    if (hasFlags) {
        return makeRuntime({
            ...baseConfig,
            Flags: config.Flags,
            configuredFlags: Option.some(config.flags),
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
