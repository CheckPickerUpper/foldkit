import { Array, Cause, Exit, Option, Schema, String, pipe } from 'effect';
import { OnCustomEvent, Prop, customElement as customElementVNode, } from '../html/index.js';
/** @internal Shared with the Scene test helpers so their error messages name
 *  the same `On*` factory this module generates. */
export const kebabToPascal = (input) => pipe(input, String.split('-'), Array.map(String.capitalize), Array.join(''));
const IDENTIFIER_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
// A conservative subset of the custom-element name grammar: lowercase start,
// then only characters that cannot carry markup. The hyphen requirement is
// checked separately so its message stays specific.
const CUSTOM_ELEMENT_NAME_PATTERN = /^[a-z][a-z0-9._-]*$/;
// Hyphenated names the custom-element spec reserves for SVG and MathML, which
// `customElements.define` rejects with a SyntaxError. They pass the character
// grammar, so they are excluded by name.
const RESERVED_CUSTOM_ELEMENT_NAMES = new Set([
    'annotation-xml',
    'color-profile',
    'font-face',
    'font-face-src',
    'font-face-uri',
    'font-face-format',
    'font-face-name',
    'missing-glyph',
]);
const isValidPropertyName = (name) => IDENTIFIER_PATTERN.test(name);
const isValidEventName = (name) => {
    if (String.isEmpty(name)) {
        return false;
    }
    else {
        return pipe(name, String.split('-'), Array.every(segment => IDENTIFIER_PATTERN.test(segment)));
    }
};
const propertyFactoryName = (propertyName) => String.capitalize(propertyName);
const eventFactoryName = (eventName) => `On${kebabToPascal(eventName)}`;
/**
 * Define a typed binding for a custom element. The returned spec describes
 * the element's properties and events with Schema, and exposes a
 * `.withMessage<Message>()` factory that yields a typed `ElementBuilder` for
 * the consumer's Message universe.
 *
 * Property changes diff across renders; declared `CustomEvent` details are
 * decoded against their Schema before the runtime converts them to Messages.
 * A detail the Schema rejects is reported to the console and dispatches no
 * Message.
 *
 * @example
 * ```ts
 * // main.ts
 * import 'vanilla-colorful/hex-color-picker.js'
 * import { CustomElement } from 'foldkit'
 *
 * const hexColorPicker = CustomElement.define({
 *   tag: 'hex-color-picker',
 *   properties: {
 *     color: Schema.String,
 *   },
 *   events: {
 *     'color-changed': Schema.Struct({ value: Schema.String }),
 *   },
 * })
 *
 * // Inside a view, with its `h` in scope:
 * const picker = hexColorPicker.withMessage(h)
 *
 * picker(
 *   [
 *     picker.Color(model.fillColor),
 *     picker.OnColorChanged(detail => ChangedFillColor({ value: detail.value })),
 *   ],
 *   [],
 * )
 * ```
 */
export const define = (config) => {
    const propertyNames = Object.keys(config.properties);
    const eventNames = Object.keys(config.events);
    validateNames({ tag: config.tag, propertyNames, eventNames });
    const buildElementBuilder = () => {
        const createVNode = customElementVNode()(config.tag);
        const elementFn = (attributes = [], children = []) => createVNode(attributes, children);
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        const builder = elementFn;
        for (const propertyName of propertyNames) {
            builder[propertyFactoryName(propertyName)] = (value) => Prop({ key: propertyName, value });
        }
        for (const [eventName, detailSchema] of Object.entries(config.events)) {
            const decodeDetail = Schema.decodeUnknownExit(detailSchema);
            const decodeEventDetail = (detail) => {
                const decodedDetail = decodeDetail(detail);
                // NOTE: `new CustomEvent(name)` leaves `detail` as `null`, while
                // `Schema.Struct({})` is the natural declaration for an event with no
                // payload. Decode the raw detail first so Schemas that accept nullish
                // values keep their declared meaning, then fall back to an empty object.
                if ((detail === null || detail === undefined) &&
                    Exit.isFailure(decodedDetail)) {
                    return decodeDetail({});
                }
                else {
                    return decodedDetail;
                }
            };
            builder[eventFactoryName(eventName)] = (toMessage) => OnCustomEvent({
                name: eventName,
                f: event => Exit.match(decodeEventDetail(event.detail), {
                    onFailure: cause => {
                        console.error(`[foldkit] CustomElement '${config.tag}' rejected the detail of a "${eventName}" event:`, Cause.squash(cause));
                        return Option.none();
                    },
                    onSuccess: detail => Option.some(toMessage(detail)),
                }),
            });
        }
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        return builder;
    };
    // NOTE: `withMessage` is called once per render, so the ElementBuilder is
    // constructed once and retyped per call. Message is erased at runtime: the
    // factories close over nothing Message-specific, exactly like the html
    // builder singleton.
    let cachedElementBuilder;
    const withMessage = (_h) => {
        cachedElementBuilder ??= buildElementBuilder();
        /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
        return cachedElementBuilder;
    };
    return {
        tag: config.tag,
        properties: config.properties,
        events: config.events,
        withMessage,
    };
};
const validateNames = (input) => {
    const context = `CustomElement.define('${input.tag}')`;
    if (!input.tag.includes('-')) {
        throw new Error(`${context}: tag '${input.tag}' is not a valid custom element name. Autonomous custom elements must contain at least one hyphen (e.g. 'fk-emoji-rating').`);
    }
    if (!CUSTOM_ELEMENT_NAME_PATTERN.test(input.tag)) {
        throw new Error(`${context}: tag '${input.tag}' is not a valid custom element name. Names must be lowercase, start with a letter, and use only letters, numbers, hyphens, dots, and underscores.`);
    }
    if (RESERVED_CUSTOM_ELEMENT_NAMES.has(input.tag)) {
        throw new Error(`${context}: tag '${input.tag}' is a reserved custom element name that the browser rejects.`);
    }
    for (const propertyName of input.propertyNames) {
        if (!isValidPropertyName(propertyName)) {
            throw new Error(`${context}: property name '${propertyName}' is not a valid JS identifier.`);
        }
    }
    for (const eventName of input.eventNames) {
        if (!isValidEventName(eventName)) {
            throw new Error(`${context}: event name '${eventName}' is not a valid kebab-case identifier. Expected lowercase segments separated by single hyphens.`);
        }
    }
    const factoryAssignments = new Map();
    const claim = (factoryName, source) => {
        const existing = factoryAssignments.get(factoryName);
        if (existing !== undefined) {
            throw new Error(`${context}: factory name '${factoryName}' is claimed by both ${existing} and ${source}.`);
        }
        factoryAssignments.set(factoryName, source);
    };
    for (const propertyName of input.propertyNames) {
        claim(propertyFactoryName(propertyName), `property '${propertyName}'`);
    }
    for (const eventName of input.eventNames) {
        claim(eventFactoryName(eventName), `event '${eventName}'`);
    }
};
