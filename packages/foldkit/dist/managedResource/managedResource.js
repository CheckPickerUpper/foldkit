import { Array, Context, Data, Effect, Option, Record, Ref, } from 'effect';
/** Typed error raised when a command accesses a managed resource that is not currently acquired. */
export class ResourceNotAvailable extends Data.TaggedError('ResourceNotAvailable') {
}
const ManagedResourceTypeId = Symbol.for('@foldkit/ManagedResource');
/** Creates a managed resource identity with a `.get` accessor for use in commands. */
export const tag = () => (key) => {
    const serviceTag = Context.Service(`@foldkit/ManagedResource/${key}`);
    const get = Effect.gen(function* () {
        const ref = yield* serviceTag;
        const maybeValue = yield* Ref.get(ref);
        return yield* Effect.fromOption(maybeValue);
    }).pipe(Effect.catchTag('NoSuchElementError', () => Effect.fail(new ResourceNotAvailable({ resource: key }))));
    return {
        [ManagedResourceTypeId]: ManagedResourceTypeId,
        key,
        get,
        _tag: serviceTag,
    };
};
/**
 * Declares a Managed Resources record. The Model and Message generics are
 * provided up front; the entries record follows, built from calls to the
 * `entry` builder passed into the inner function.
 *
 * Use this when a resource is expensive or stateful and should only exist while
 * the model is in a particular state: a camera stream during a video call, a
 * WebSocket connection while on a chat page, or a Web Worker pool during a
 * computation. For resources that live for the entire application lifetime, use
 * the static `resources` config instead.
 *
 * Reach for `ManagedResource.aggregate` to combine multiple records, and
 * `ManagedResource.lift` to translate a child Submodel's record into a parent
 * context.
 *
 * **Lifecycle** — The runtime watches each entry's `modelToMaybeRequirements`
 * after every model update, structurally comparing the result against the
 * previous value:
 *
 * - `Option.none()` → `Option.some(params)`: calls `acquire(params)`, then
 *   dispatches `onAcquired(value)`.
 * - `Option.some(paramsA)` → `Option.some(paramsB)` (structurally different):
 *   releases the old resource, then acquires a new one with `paramsB`.
 * - `Option.some(params)` → `Option.none()`: calls `release(value)`, then
 *   dispatches `onReleased()`. No re-acquisition occurs.
 *
 * If `acquire` fails, `onAcquireError` is dispatched and the resource daemon
 * continues watching for the next requirements change: a failed acquisition
 * does not crash the application.
 *
 * **Config fields:**
 *
 * - `resource` — The identity tag created with `ManagedResource.tag`. Appears
 *   in the Effect R channel so commands that call `.get` are type-checked.
 * - `modelToMaybeRequirements` — Extracts requirements from the model.
 *   `Option.none()` means "release", `Option.some(params)` means
 *   "acquire/re-acquire if params changed". For resources with no
 *   parameters, use `Schema.Option(Schema.Null)` and return `Option.some(null)`.
 * - `acquire` — Creates the resource from the unwrapped params. The returned
 *   Effect should fail when acquisition fails: errors in the error channel
 *   flow to `onAcquireError` as a message instead of crashing the runtime.
 *   `acquire` runs with the resource-lifetime `Scope.Scope` in its context, so
 *   it can build an Effect `Layer` with `Layer.build` or register finalizers
 *   with `Effect.addFinalizer` whose teardown is tied to the resource. Those
 *   finalizers run when the resource is released or re-acquired, after the
 *   explicit `release` callback (scope finalizers run in last-in-first-out
 *   order, and the runtime registers `release` after `acquire` completes). A
 *   `Layer`-built resource therefore needs only `release: () => Effect.void`:
 *   the `Layer` finalizers run automatically when the scope closes.
 * - `release` — Tears down the resource. Errors thrown here are silently
 *   swallowed, but the runtime still clears the resource reference and
 *   dispatches `onReleased()` so bookkeeping completes. Resources that
 *   register their teardown as scope finalizers in `acquire` leave this as
 *   `() => Effect.void`.
 * - `onAcquired` — Message dispatched when `acquire` succeeds.
 * - `onAcquireError` — Message dispatched when `acquire` fails.
 * - `onReleased` — Message dispatched after `release` is attempted.
 *
 * @example
 * ```ts
 * const CameraStream = ManagedResource.tag<MediaStream>()('CameraStream')
 *
 * const managedResources = ManagedResource.make<Model, Message>()(entry => ({
 *   camera: entry(Schema.Option(Schema.Struct({ facingMode: Schema.String })), {
 *     resource: CameraStream,
 *     modelToMaybeRequirements: model =>
 *       pipe(
 *         model.callState,
 *         Option.liftPredicate(
 *           (callState): callState is typeof InCall.Type =>
 *             callState._tag === 'InCall',
 *         ),
 *         Option.map(callState => ({ facingMode: callState.facingMode })),
 *       ),
 *     acquire: ({ facingMode }) =>
 *       Effect.tryPromise(() =>
 *         navigator.mediaDevices.getUserMedia({ video: { facingMode } }),
 *       ),
 *     release: stream =>
 *       Effect.sync(() => stream.getTracks().forEach(track => track.stop())),
 *     onAcquired: () => AcquiredCamera(),
 *     onAcquireError: error => FailedAcquireCamera({ error: String(error) }),
 *     onReleased: () => ReleasedCamera(),
 *   }),
 * }))
 * ```
 *
 * @see {@link ManagedResource.tag} for creating the resource identity.
 */
export const make = () => 
// NOTE: the Entries constraint is the brand alone, not Entry. Naming Entry
// here hands the checker a concrete onAcquired signature through the return
// position, which poisons contextual typing of destructured onAcquired
// parameters at every entry call site (their bindings become any).
(build) => {
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    const entry = ((schema, config) => ({
        schema,
        ...config,
    }));
    return build(entry);
};
/**
 * Lifts a record of child Managed Resources into a parent's Model and Message
 * context, applying a Model accessor and a Message wrapper uniformly to every
 * entry. Per-entry requirements schemas and resource services are preserved.
 *
 * `read` returns `Some(childModel)` while the child exists and `None` while
 * it is absent.
 * An absent child releases its resources without reading their requirements.
 * Use `Option.some` for a child that is always present. Each child's
 * requirements must be `Schema.Option`-wrapped so child absence and the
 * child's own release condition follow the same acquire/release lifecycle.
 */
export const lift = (resources) => (config) => 
/* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
Record.map(resources, resource => ({
    schema: resource.schema,
    resource: resource.resource,
    modelToMaybeRequirements: (parentModel) => Option.flatMap(config.read(parentModel), resource.modelToMaybeRequirements),
    acquire: resource.acquire,
    release: resource.release,
    onAcquired: (value) => config.toParentMessage(resource.onAcquired(value)),
    onReleased: () => config.toParentMessage(resource.onReleased()),
    onAcquireError: (error) => config.toParentMessage(resource.onAcquireError(error)),
}));
const mergeResources = (records) => {
    const result = {};
    for (const record of records) {
        for (const key of Object.keys(record)) {
            if (Object.hasOwn(result, key)) {
                throw new Error(`ManagedResource.aggregate: duplicate key "${key}" across records`);
            }
            Object.defineProperty(result, key, {
                configurable: true,
                enumerable: true,
                value: record[key],
                writable: true,
            });
        }
    }
    return result;
};
/**
 * Combines multiple Managed Resources records into one. Throws on duplicate
 * keys so a misconfigured aggregate fails loudly at startup rather than
 * silently overriding.
 *
 * Pass the records directly and the Model and Message are read off them. The
 * Model of the first record is the one every later record is checked against,
 * so a record from another Model universe fails at its own argument position.
 * Message widens to the union across all records.
 *
 * The result keeps each record's keys, each entry's requirements schema and
 * resource service, and the arity of each `onAcquired` handler. Read the
 * service union off the result with {@link ServicesOf}.
 *
 * The curried form remains available for a record that has to be typed before
 * its entries exist, such as a value annotated at a module boundary.
 *
 * @example
 * ```ts
 * const managedResources = ManagedResource.aggregate(
 *   playgroundManagedResources,
 *   notePlayerManagedResources,
 * )
 * ```
 */
export const aggregate = ((...records) => {
    return Array.match(records, {
        onEmpty: () => (...curriedRecords) => mergeResources(curriedRecords),
        onNonEmpty: mergeResources,
    });
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
});
