import { Array, Effect, Number, Schema } from 'effect';
import * as Command from '../../command/index.js';
import * as Interruptible from '../../command/interruptible/index.js';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
// MODEL
export const UploadStatus = Schema.Literals([
    'Uploading',
    'Done',
    'Cancelled',
    'Failed',
]);
export const Upload = Schema.Struct({
    id: Schema.Number,
    status: UploadStatus,
});
export const Model = Schema.Struct({
    uploadId: Schema.Number,
    uploads: Schema.Array(Upload),
});
// MESSAGE
export const Message = defineMessageUnion({
    ClickedStartUpload: {},
    ClickedRetryUpload: { uploadId: Schema.Number },
    ClickedCancelUpload: { uploadId: Schema.Number },
    SucceededUploadFile: { uploadId: Schema.Number },
    FailedUploadFile: { uploadId: Schema.Number },
    CompletedCancelUploadFile: {
        uploadId: Schema.Number,
        outcome: Interruptible.Outcome,
    },
});
// COMMAND
export const UploadFileArgs = Schema.Struct({ uploadId: Schema.Number });
export const UploadFile = Command.define('UploadFile', {
    args: UploadFileArgs.fields,
    messages: [Message.SucceededUploadFile, Message.FailedUploadFile],
    interrupt: {
        keyFields: ['uploadId'],
        toKey: ({ uploadId }) => String(uploadId),
    },
    execute: ({ uploadId }) => Effect.as(Effect.never, Message.SucceededUploadFile({ uploadId })),
});
export const CancelUploadFile = ({ uploadId }) => UploadFile.Interrupt({ uploadId }, outcome => Message.CompletedCancelUploadFile({ uploadId, outcome }));
// INIT
export const initialModel = { uploadId: 0, uploads: [] };
// UPDATE
const setStatusById = (uploadId, status) => Array.map((upload) => upload.id === uploadId
    ? modifyFields(upload, { status: () => status })
    : upload);
export const update = (model, message) => Message.match(message, {
    ClickedStartUpload: () => {
        const startedUpload = {
            id: model.uploadId,
            status: 'Uploading',
        };
        return {
            model: modifyFields(model, {
                uploadId: Number.increment,
                uploads: Array.append(startedUpload),
            }),
            commands: [UploadFile({ uploadId: model.uploadId })],
        };
    },
    ClickedRetryUpload: ({ uploadId }) => ({
        model: modifyFields(model, {
            uploads: setStatusById(uploadId, 'Uploading'),
        }),
        commands: [UploadFile({ uploadId })],
    }),
    ClickedCancelUpload: ({ uploadId }) => ({
        model,
        commands: [CancelUploadFile({ uploadId })],
    }),
    SucceededUploadFile: ({ uploadId }) => ({
        model: modifyFields(model, { uploads: setStatusById(uploadId, 'Done') }),
    }),
    FailedUploadFile: ({ uploadId }) => ({
        model: modifyFields(model, {
            uploads: setStatusById(uploadId, 'Failed'),
        }),
    }),
    CompletedCancelUploadFile: ({ uploadId, outcome }) => Interruptible.Outcome.match(outcome, {
        Interrupted: () => ({
            model: modifyFields(model, {
                uploads: setStatusById(uploadId, 'Cancelled'),
            }),
        }),
        NotFound: () => ({ model }),
    }),
});
// VIEW
export const view = (model, h) => {
    const body = h.div([], [
        h.button([h.OnClick(Message.ClickedStartUpload())], ['Start upload']),
        h.ul([], Array.map(model.uploads, upload => h.keyed('li')(String(upload.id), [], [
            h.span([], [`upload ${upload.id}: ${upload.status}`]),
            h.button([
                h.OnClick(Message.ClickedCancelUpload({ uploadId: upload.id })),
            ], [`Cancel upload ${upload.id}`]),
        ]))),
    ]);
    return { title: 'Uploads', body };
};
