import { Array, Function, Option, pipe } from 'effect';
import { mapMessage, mapMessages } from '../command/index.js';
/** Adds a known or optional OutMessage to a plain update return while
 *  preserving its Model and Commands. Use this helper when attaching to an
 *  existing return or when the value has the type `OutMessage | undefined`.
 *  `undefined` means that the operation emitted no OutMessage, so the returned
 *  record omits the property.
 *
 *  The input must be a {@link Return}, so this helper cannot replace an
 *  OutMessage that an update already emitted.
 *
 *  ```ts
 *  const editorSave = Update.combine(model, [writeDraft, clearErrors])
 *
 *  return pipe(editorSave, Update.withOutMessage(outMessage))
 *  ```
 *
 *  When the OutMessage is already known while constructing a new result,
 *  include it directly: `{ model, commands, outMessage }`. If the OutMessage
 *  may be `undefined`, pass the new result first:
 *  `Update.withOutMessage({ model, commands }, outMessage)`. */
export const withOutMessage = Function.dual(2, (updateReturn, outMessage) => outMessage === undefined ? updateReturn : { ...updateReturn, outMessage });
/** Composes a list of update steps into one. Each step runs against the
 *  Model the previous step produced, and every step's Commands are
 *  concatenated into a single batch, in step order.
 *
 *  Dual: call it data-first with the Model to run the steps now
 *  (`combine(model, steps)` returns a {@link Return}), or data-last with
 *  only the steps to build a composable {@link Step} that runs later
 *  (`combine(steps)`, for a `pipe` or a nested step list).
 *
 *  Steps only ever accumulate Commands; a step cannot cancel or replace
 *  another step's Commands, and no Command runs during the fold. The
 *  runtime runs the batch after update returns. `combine([])` returns
 *  `{ model }`.
 *
 *  ```ts
 *  SucceededUpdateNote: ({ note }) =>
 *    combine(model, [
 *      replaceNoteInCaches(note),
 *      refreshNote(note.id),
 *      refreshAllNotes,
 *      refreshNotebookNotes(note.maybeNotebookId),
 *      ...(hasMoved ? [refreshNotebookNotes(previousNotebookId)] : []),
 *      showToast('Success', `Updated ${note.title}`),
 *    ])
 *  ``` */
export const combine = Function.dual(2, (model, steps) => {
    const seed = { model };
    return Array.reduce(steps, seed, (current, step) => {
        const next = step(current.model);
        const commands = [...(current.commands ?? []), ...(next.commands ?? [])];
        return { model: next.model, commands };
    });
});
/** Turns a {@link Refreshable} into an update step that revalidates one
 *  cache: read the entry, ask `revalidate` whether it should transition,
 *  and only when it says yes write the transitioned state and emit the
 *  load Command. When `revalidate` returns `None` (a missing entry, or a
 *  state with nothing to revalidate) the step returns `{ model }`: same
 *  Model, no Command. A handler can list every affected cache, and only the
 *  caches that currently hold data reload.
 *
 *  ```ts
 *  const refreshAllNotes = refresh({
 *    read: model => Option.some(model.allNotes),
 *    revalidate: AsyncData.revalidate,
 *    write: (model, nextAllNotes) => modifyFields(model, { allNotes: () => nextAllNotes }),
 *    load: LoadAllNotes(),
 *  })
 *  ``` */
export const refresh = (refreshable) => model => pipe(refreshable.read(model), Option.flatMap(refreshable.revalidate), Option.match({
    onNone: () => ({ model }),
    onSome: next => ({
        model: refreshable.write(model, next),
        commands: [refreshable.load],
    }),
}));
/** Folds a child Submodel's update into the parent: the update half of
 *  embedding a child, complementing `h.submodel` on the view half. Give
 *  it the facts that vary per child (a {@link ChildFold}, or a
 *  {@link ChildFoldWithOutMessage} when the child's update returns
 *  OutMessages) and it returns a dual {@link Fold}:
 *
 *  ```ts
 *  const foldSearch = Update.foldChild({
 *    update: Search.update,
 *    read: (model: Model) => Option.some(model.search),
 *    write: (model, nextSearch) => modifyFields(model, { search: () => nextSearch }),
 *    toParentMessage: message => GotSearchMessage({ message }),
 *  })
 *
 *  // in the parent update
 *  GotSearchMessage: ({ message }) => foldSearch(model, message),
 *  ```
 *
 *  The fold runs `update` against the child Model `read` returns, writes
 *  the child back, and lifts the child's Commands through
 *  `toParentMessage`. When `read` returns `None` the fold returns
 *  `{ model }`: a Message for an unmounted child is a no-op. When the
 *  child's update returns an OutMessage, `foldOutMessage` runs against
 *  the Model with the child already written back, and its Commands
 *  follow the child's in the returned batch.
 *
 *  `foldOutMessage` takes an optional second parameter, a
 *  {@link FoldContext} carrying `liftCommand` and `liftCommands` bound to
 *  this config's `toParentMessage`. Reach for it when the Step returns a
 *  Command that produces the child's Message, such as an animating
 *  component's overridable leave Command.
 *
 *  A parent that is itself a Submodel receives a
 *  {@link FoldWithOutMessage} when `foldOutMessage` emits a derived parent
 *  OutMessage. Add `toParentOutMessage` only when at least one child OutMessage
 *  should continue to the current Submodel's parent. When provided,
 *  `foldOutMessage` still handles forwarded variants locally. A derived
 *  OutMessage replaces the one-to-one lift for the dispatch. When the Step
 *  emits nothing, the lift runs as usual.
 *
 *  An entry point that takes nothing but the child Model, such as
 *  `Dialog.close`, has no input to pass: fold it with
 *  {@link foldChildStep}, which returns the {@link Step} directly.
 *
 *  `update` closes over per-dispatch context, and the data-last form
 *  composes with {@link combine}, here to put a navigation Command ahead
 *  of the child's:
 *
 *  ```ts
 *  const enterJoinedRoom = (roomId: string, player: Player): UpdateStep =>
 *    Update.combine([
 *      model => ({ model, commands: [NavigateToRoom({ roomId })] }),
 *      Update.foldChild({
 *        update: (room: Room.Model, joinedPlayer: Player) =>
 *          Room.informJoined(room, joinedPlayer, { roomId }),
 *        read: readRoom,
 *        write: writeRoom,
 *        toParentMessage: toGotRoomMessage,
 *      })(player),
 *    ])
 *  ``` */
export const foldChild = (childFold) => {
    const context = makeFoldContext(childFold.toParentMessage);
    return Function.dual(2, (model, input) => runChildFold(childFold, context, model, input));
};
/** Folds one Submodel selected by key into the parent update. `readAt` and
 * `writeAt` use the key to find and replace the child Model.
 * `toParentMessage` receives the key when wrapping child Messages. The returned
 * {@link FoldAt} runs data-first as `fold(model, key, input)` and data-last
 * as `fold(key, input)` for {@link combine}.
 *
 * When `readAt` returns `None` for the key, the fold returns `{ model }`.
 *
 * `foldOutMessage` takes the key and a {@link FoldContext} of lifters bound
 * to `toParentMessage`, then returns a matcher that produces a parent Step.
 * Callbacks that do not need the lifters can omit the context parameter.
 * To forward a child OutMessage, `toParentOutMessage` takes the key and
 * returns a matcher that produces a parent OutMessage. Both factories are
 * skipped when the child emits no OutMessage. If the local Step derives a
 * parent OutMessage, that result takes precedence over forwarding.
 *
 * For example, the parent stores Applicant Submodels in an array and uses each
 * entry's stable id as its key:
 *
 * ```ts
 * const foldApplicant = Update.foldChildAt({
 *   update: Applicant.update,
 *   readAt: (model: Model, entryId: string) =>
 *     Option.map(
 *       Array.findFirst(
 *         model.applicants,
 *         applicant => applicant.id === entryId,
 *       ),
 *       applicant => applicant.entry,
 *     ),
 *   writeAt: (model, entryId, nextEntry) =>
 *     modifyFields(model, {
 *       applicants: Array.map(applicant =>
 *         applicant.id === entryId
 *           ? modifyFields(applicant, { entry: () => nextEntry })
 *           : applicant,
 *       ),
 *     }),
 *   toParentMessage: (entryId, message) =>
 *     Message.GotApplicantMessage({ entryId, message }),
 * })
 *
 * GotApplicantMessage: ({ entryId, message }) =>
 *   foldApplicant(model, entryId, message)
 * ```
 *
 * When only one child is active at a time, store that one Model and an
 * `Option` of its key instead of a collection. */
export const foldChildAt = (keyedFold) => Function.dual(3, (model, key, input) => {
    const toParentMessage = (message) => keyedFold.toParentMessage(key, message);
    const toParentOutMessage = keyedFold.toParentOutMessage;
    const foldOutMessage = keyedFold.foldOutMessage;
    const childFold = {
        update: keyedFold.update,
        read: parentModel => keyedFold.readAt(parentModel, key),
        write: (parentModel, nextChildModel) => keyedFold.writeAt(parentModel, key, nextChildModel),
        toParentMessage,
        ...(toParentOutMessage === undefined
            ? {}
            : {
                toParentOutMessage: (outMessage) => toParentOutMessage(key)(outMessage),
            }),
        ...(foldOutMessage === undefined
            ? {}
            : {
                foldOutMessage: (outMessage, context) => foldOutMessage(key, context)(outMessage),
            }),
    };
    return runChildFold(childFold, makeFoldContext(toParentMessage), model, input);
});
const makeFoldContext = (toParentMessage) => ({
    liftCommand: command => mapMessage(command, toParentMessage),
    liftCommands: commands => mapMessages(commands, toParentMessage),
});
const runChildFold = (childFold, context, model, input) => pipe(model, childFold.read, Option.match({
    onNone: () => ({ model }),
    onSome: childModel => {
        const childUpdate = childFold.update(childModel, input);
        const modelWithChild = childFold.write(model, childUpdate.model);
        return finalizeChildFold(childUpdate, modelWithChild, childFold, context);
    },
}));
const finalizeChildFold = (childReturn, modelWithChild, childFold, context) => {
    const mappedCommands = mapMessages(childReturn.commands, childFold.toParentMessage);
    const update = childFold.foldOutMessage === undefined ||
        childReturn.outMessage === undefined
        ? { model: modelWithChild, commands: mappedCommands }
        : appendOutMessageStep(childFold.foldOutMessage, childReturn.outMessage, context, modelWithChild, mappedCommands);
    if (update.outMessage !== undefined) {
        return update;
    }
    if (childFold.toParentOutMessage === undefined ||
        childReturn.outMessage === undefined) {
        return update;
    }
    const parentOutMessage = childFold.toParentOutMessage(childReturn.outMessage);
    return parentOutMessage === undefined
        ? update
        : { ...update, outMessage: parentOutMessage };
};
/** Folds a child entry point that takes nothing but the child Model, and
 *  returns the {@link Step} directly. Everything else matches
 *  {@link foldChild}: the child is read, updated, and written back, its
 *  Commands are lifted through `toParentMessage`, a `None` from `read` makes
 *  the Step a no-op, and `foldOutMessage` runs against the Model with the
 *  child already written back.
 *
 *  Reach for it wherever a Submodel exposes a no-argument entry point, so the
 *  call site composes with {@link combine} as a plain Step and never invents
 *  an input the child does not take:
 *
 *  ```ts
 *  const foldMobileMenuDialogClose = Update.foldChildStep({
 *    update: Dialog.close,
 *    read: readMobileMenuDialog,
 *    write: writeMobileMenuDialog,
 *    toParentMessage: toGotMobileMenuDialogMessage,
 *    foldOutMessage: foldMobileMenuDialogOutMessage,
 *  })
 *
 *  // in the parent update
 *  Update.combine(model, [writeRouteFields, foldMobileMenuDialogClose])
 *  ```
 *
 *  `foldOutMessage` takes the same optional second parameter as
 *  {@link foldChild}: a {@link FoldContext} carrying `liftCommand` and
 *  `liftCommands` bound to this config's `toParentMessage`, for a Command the
 *  Step returns whose result is the child's Message.
 *
 *  A parent that is itself a Submodel receives a
 *  {@link StepWithOutMessage} when `foldOutMessage` emits a derived parent
 *  OutMessage. Add `toParentOutMessage` only when at least one child OutMessage
 *  should continue to the current Submodel's parent. When provided,
 *  `foldOutMessage` still handles forwarded variants locally. A derived
 *  OutMessage replaces the one-to-one lift for the dispatch. When the Step
 *  emits nothing, the lift runs as usual. */
export const foldChildStep = (childFold) => {
    const context = makeFoldContext(childFold.toParentMessage);
    return (model) => runChildFold(childFold, context, model, undefined);
};
const appendOutMessageStep = (foldOutMessage, outMessage, context, modelWithChild, mappedCommands) => {
    const outMessageFold = foldOutMessage(outMessage, context)(modelWithChild);
    const commands = [...mappedCommands, ...(outMessageFold.commands ?? [])];
    return { ...outMessageFold, commands };
};
/** Builds a parent Model from a child's init or boot result, lifts the child's
 *  Commands through `toParentMessage`, and handles any child OutMessage.
 *  Call it data-first with the completed child result and the parent adapters.
 *
 *  `toParentModel` constructs the complete parent Model before `foldOutMessage`
 *  runs. The fold receives the same {@link FoldContext} as {@link foldChild},
 *  and its Commands follow the mapped child Commands. The returned Message
 *  and service requirements include both the child's mapped Commands and the
 *  OutMessage Step's Commands.
 *
 *  For example, a parent can initialize a search Submodel that requests its
 *  first query during boot:
 *
 *  ```ts
 *  const foldSearchOutMessage = Search.OutMessage.match<Update.Step<Model, Message>>({
 *    RequestedSearch: ({ query }) => model => ({
 *      model: modifyFields(model, { results: () => AsyncData.Loading() }),
 *      commands: [FetchResults({ query })],
 *    }),
 *  })
 *
 *  const init = (): Update.Return<Model, Message> =>
 *    Update.foldChildInit(Search.boot({ query: '' }), {
 *      toParentModel: search => Model.make({ search, results: AsyncData.Idle() }),
 *      toParentMessage: toGotSearchMessage,
 *      foldOutMessage: foldSearchOutMessage,
 *    })
 *  ```
 *
 *  A child result that can emit an OutMessage requires `foldOutMessage` or
 *  `toParentOutMessage`. A local fold returning {@link Step} produces a plain
 *  {@link Return}; a fold returning {@link StepWithOutMessage} produces a
 *  {@link ReturnWithOutMessage}. Add `toParentOutMessage` to forward child
 *  OutMessages, optionally alongside local handling. A derived OutMessage
 *  replaces the forwarded one. When the child emits nothing, neither adapter
 *  runs and the result omits `outMessage`.
 */
export const foldChildInit = (childInit, childFold) => {
    const model = childFold.toParentModel(childInit.model);
    const context = makeFoldContext(childFold.toParentMessage);
    return finalizeChildFold(childInit, model, childFold, context);
};
/** Builds a complete parent Model from named child init or boot results before
 *  handling any of their OutMessages. Call this function data-first.
 *
 *  `toParentModel` receives the record of child Models and runs exactly once.
 *  The `folds` record has the same keys as `childInits`. Each fold receives the
 *  Model produced by the preceding fold, so a change to another child is kept.
 *  Folds follow the record's own-key order: array-index keys first in numeric
 *  order, then other string keys in insertion order, then Symbols in insertion
 *  order.
 *  Prefer descriptive string keys to make that order visible at the call site.
 *
 *  For example, a Workspace Submodel contains Search and Editor Submodels:
 *
 *  ```ts
 *  const init = (): Update.Return<Model, Message> =>
 *    Update.foldChildInits(
 *      { search: Search.init(), editor: Editor.init() },
 *      {
 *        toParentModel: ({ search, editor }) => Model.make({ search, editor }),
 *        folds: {
 *          search: {
 *            toParentMessage: message => Message.GotSearchMessage({ message }),
 *          },
 *          editor: {
 *            toParentMessage: message => Message.GotEditorMessage({ message }),
 *          },
 *        },
 *      },
 *    )
 *  ```
 *
 *  Add `foldOutMessage` to handle a child's OutMessage against the completed
 *  parent Model. The Editor fold also sees changes made by the Search fold.
 *  For each child, mapped child Commands precede Commands from its OutMessage
 *  fold. All Commands for that child precede the next child's Commands. Array
 *  order does not guarantee execution or completion order. Each fold receives
 *  its own {@link FoldContext}; Message and service requirement unions include
 *  every child and OutMessage Step. When using the context, annotate both
 *  handler parameters, for example `(outMessage: Search.OutMessage,
 *  context: Update.FoldContext<Search.Message, Message>)`. An unannotated
 *  context has an `unknown` parent Message. The annotated context is checked
 *  against the same entry's `toParentMessage`.
 *
 *  Each entry supports the same local handling and forwarding as
 *  {@link foldChildInit}. A child that can emit an OutMessage requires
 *  `foldOutMessage` or `toParentOutMessage`. A derived parent OutMessage takes
 *  precedence over forwarding within that entry.
 *
 *  TypeScript can leave an inline generic `match` adapter unresolved. Name the
 *  adapter or pass its output type explicitly to keep the exact Message,
 *  OutMessage, and service types. If an entry remains unresolved, the return
 *  keeps the parent Model type and widens those other types to `unknown` rather
 *  than incorrectly reporting `never`.
 *
 *  If any entry can emit a parent OutMessage, supply `resolveOutMessage` to
 *  construct the single final OutMessage. It receives optional parent
 *  OutMessages under their child keys, followed by the final parent Model.
 *  For example, combine a restored query and a restored draft into one
 *  `RestoredWorkspace` OutMessage that preserves both results. Choosing one
 *  child's OutMessage discards the other and needs an application-specific
 *  reason. The resolver runs after all folds, only when at least one entry
 *  emitted an OutMessage. If the final Model alone contains everything needed,
 *  local folds followed by {@link withOutMessage} can report the parent result.
 *  Return `undefined` to emit nothing. Local-only folds return {@link Return};
 *  outward-capable folds return {@link ReturnWithOutMessage}. Absent child
 *  OutMessages skip their handlers, and absent final OutMessages omit the
 *  `outMessage` property.
 */
export const foldChildInits = (childInits, configuration) => {
    const childKeys = Reflect.ownKeys(childInits);
    const foldKeys = Reflect.ownKeys(configuration.folds);
    if (childKeys.length !== foldKeys.length ||
        foldKeys.some(key => !Object.hasOwn(childInits, key))) {
        throw new Error('foldChildInits requires one fold for each child init and no extra folds');
    }
    const models = Object.fromEntries(childKeys.map(key => {
        const childInit = childInits[key];
        if (childInit === undefined) {
            throw new Error('foldChildInits requires a result for each child init');
        }
        return [key, childInit.model];
    }));
    const initialModel = configuration.toParentModel(models);
    const completed = foldKeys.reduce((current, key) => {
        const childInit = childInits[key];
        const childFold = configuration.folds[key];
        if (childInit === undefined || childFold === undefined) {
            throw new Error('foldChildInits requires a result and fold for each child');
        }
        if (childInit.outMessage !== undefined &&
            childFold.foldOutMessage === undefined &&
            childFold.toParentOutMessage === undefined) {
            throw new Error('foldChildInits requires a handler for each child OutMessage');
        }
        const childInitFold = finalizeChildFold(childInit, current.model, childFold, makeFoldContext(childFold.toParentMessage));
        return {
            model: childInitFold.model,
            commands: [...current.commands, ...(childInitFold.commands ?? [])],
            outMessages: childInitFold.outMessage === undefined
                ? current.outMessages
                : [...current.outMessages, [key, childInitFold.outMessage]],
        };
    }, {
        model: initialModel,
        commands: Array.empty(),
        outMessages: Array.empty(),
    });
    const parentInit = { model: completed.model, commands: completed.commands };
    if (Array.isReadonlyArrayEmpty(completed.outMessages)) {
        return parentInit;
    }
    if (configuration.resolveOutMessage === undefined) {
        throw new Error('foldChildInits requires resolveOutMessage when a fold emits a parent OutMessage');
    }
    const outMessage = configuration.resolveOutMessage(Object.fromEntries(completed.outMessages), completed.model);
    return outMessage === undefined ? parentInit : { ...parentInit, outMessage };
};
