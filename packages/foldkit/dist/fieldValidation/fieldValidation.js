import { Array, Function, Option, Result, Schema, String, pipe } from 'effect';
import { resolveMessage } from './rule.js';
/** Constructs a `NotValidated` state. */
export const NotValidated = (field) => ({
    _tag: 'NotValidated',
    value: field.value,
});
/** Constructs a `Validating` state. */
export const Validating = (field) => ({
    _tag: 'Validating',
    value: field.value,
});
/** Constructs a `Valid` state. */
export const Valid = (field) => ({
    _tag: 'Valid',
    value: field.value,
});
/** Constructs an `Invalid` state. */
export const Invalid = (field) => ({
    _tag: 'Invalid',
    value: field.value,
    errors: field.errors,
});
/** Builds the four-state `Field` Schema for a value of the given Schema. Put the
 *  result in your Model. The value Schema should match what the control
 *  actually holds as the user edits, not the type you parse it into:
 *  `Field(Schema.String)` for text inputs, `Field(Schema.Array(Schema.String))` for a
 *  multi-select. A scalar like a checkbox's boolean usually stays plain
 *  `Schema.Boolean` in the Model; wrap it in `Field` only when it needs the
 *  validation lifecycle. Validation rules stay separate, in a `makeRules`
 *  bundle. */
export const Field = (valueSchema) => Schema.Union([
    Schema.TaggedStruct('NotValidated', { value: valueSchema }),
    Schema.TaggedStruct('Validating', { value: valueSchema }),
    Schema.TaggedStruct('Valid', { value: valueSchema }),
    Schema.TaggedStruct('Invalid', {
        value: valueSchema,
        errors: Schema.NonEmptyArray(Schema.String),
    }),
]);
const isEmptyValue = (value) => {
    if (typeof value === 'string') {
        return String.isEmpty(value);
    }
    if (Array.isArray(value)) {
        return Array.isReadonlyArrayEmpty(value);
    }
    return false;
};
/** Creates a `Rules` bundle from options. The value type defaults to `string`;
 *  for other field values, annotate it: `makeRules<ReadonlyArray<Tag>>({ ... })`. */
export const makeRules = (options = {}) => ({
    requiredMessage: Option.fromNullishOr(options.required),
    rules: options.rules ?? [],
    isEmpty: options.isEmpty ?? isEmptyValue,
});
// OPERATIONS
/** Handles every field state. `onNotValidated`, `onValidating`, and `onValid`
 *  each receive the state's `value`; `onInvalid` alone receives the whole
 *  `{ value, errors }` payload object because `Invalid` carries two fields.
 *  Data-first with the field, or data-last for pipelines.
 *
 *  @example
 *  ```typescript
 *  FieldValidation.match(model.email, {
 *    onNotValidated: () => 'Not checked yet',
 *    onValidating: value => `Checking ${value}...`,
 *    onValid: () => 'Looks good',
 *    onInvalid: ({ errors }) => errors.join(', '),
 *  })
 *  ```
 */
// NOTE: match uses a refinement chain instead of Match because
// tagsExhaustive returns Unify<B>, which does not reduce when the
// handlers return a caller's naked generic.
export const match = Function.dual(2, (self, handlers) => {
    if (self._tag === 'NotValidated') {
        return handlers.onNotValidated(self.value);
    }
    if (self._tag === 'Validating') {
        return handlers.onValidating(self.value);
    }
    if (self._tag === 'Valid') {
        return handlers.onValid(self.value);
    }
    return handlers.onInvalid({ value: self.value, errors: self.errors });
});
/** Validates a new value and returns the next field state.
 *
 *  For required fields, an empty value produces `Invalid` with the
 *  required message. For optional fields, an empty value produces
 *  `NotValidated`. Non-empty values run through the field's rules;
 *  the first failure becomes `Invalid`, otherwise the result is `Valid`. */
export const validate = (rules) => (value) => {
    if (rules.isEmpty(value)) {
        return Option.match(rules.requiredMessage, {
            onNone: () => NotValidated({ value }),
            onSome: message => Invalid({ value, errors: [resolveMessage(message, value)] }),
        });
    }
    return pipe(rules.rules, Array.findFirst(([predicate]) => !predicate(value)), Option.match({
        onNone: () => Valid({ value }),
        onSome: ([, message]) => Invalid({ value, errors: [resolveMessage(message, value)] }),
    }));
};
/** Like `validate` but collects every failing rule into the
 *  `Invalid` state's errors array instead of stopping at the first. */
export const validateAll = (rules) => (value) => {
    if (rules.isEmpty(value)) {
        return Option.match(rules.requiredMessage, {
            onNone: () => NotValidated({ value }),
            onSome: message => Invalid({ value, errors: [resolveMessage(message, value)] }),
        });
    }
    return pipe(rules.rules, Array.filterMap(([predicate, message]) => !predicate(value)
        ? Result.succeed(resolveMessage(message, value))
        : Result.failVoid), Array.match({
        onEmpty: () => Valid({ value }),
        onNonEmpty: errors => Invalid({ value, errors }),
    }));
};
/** Returns true when the field's current state is acceptable given its
 *  rules. For required fields, only `Valid` returns `true`. For optional
 *  fields, `Valid` or `NotValidated` both return `true`. `Invalid` and
 *  `Validating` always return `false`.
 *
 *  The name is distinct from the `Valid` tag on purpose: `isValid`
 *  answers "is this state an acceptable result?", which for an optional
 *  field is broader than `_tag === 'Valid'`. For pattern-matching on the
 *  state itself, check the `_tag` directly. */
export const isValid = (rules) => (state) => {
    if (state._tag === 'Invalid' || state._tag === 'Validating') {
        return false;
    }
    if (Option.isSome(rules.requiredMessage)) {
        return state._tag === 'Valid';
    }
    return true;
};
/** Returns true when the rules mark the field as required. Useful for
 *  rendering affordances like a `*` next to required field labels. */
export const isRequired = (rules) => Option.isSome(rules.requiredMessage);
/** Returns true when the state's tag is `Invalid`. Tag-only predicate;
 *  unlike `!isValid(rules)(state)`, this does not treat `NotValidated`
 *  or `Validating` as errors. Use for "has the user seen a rule failure
 *  on this field?" affordances like red borders or per-step error
 *  indicators. */
export const isInvalid = (state) => state._tag === 'Invalid';
/** Returns true when every field is acceptable per its rules, by `isValid`.
 *  Each pair is a field's `[state, rules]`. The pairs in one call share a
 *  value type, so a call gates fields of a single type; for a form that mixes
 *  types, call `allValid` once per type and combine the results with `&&`.
 *  Use for form-level submit gates. */
export const allValid = (pairs) => Array.every(pairs, ([state, rules]) => isValid(rules)(state));
/** Returns true when any state in the input has tag `Invalid`. Use for
 *  "this step/section has errors" affordances, independent of rules. */
export const anyInvalid = (states) => Array.some(states, isInvalid);
