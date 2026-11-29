import { Schema } from 'effect';
import { File } from '../../file/index.js';
import { defineMessageUnion } from '../../message/index.js';
import { modifyFields } from '../../struct/index.js';
export const initialModel = { receivedFiles: [] };
// MESSAGE
export const Message = defineMessageUnion({
    ReceivedFiles: { files: Schema.Array(File) },
});
// UPDATE
export const update = (model, message) => Message.match(message, {
    ReceivedFiles: ({ files }) => ({
        model: modifyFields(model, { receivedFiles: () => files }),
    }),
});
// VIEW
export const view = (model, h) => {
    return h.div([], [
        h.input([
            h.Key('file-input'),
            h.AriaLabel('resume'),
            h.Type('file'),
            h.OnFileChange(files => Message.ReceivedFiles({ files })),
        ]),
        h.div([
            h.Key('drop-zone'),
            h.AriaLabel('attachments'),
            h.OnDropFiles(files => Message.ReceivedFiles({ files })),
        ], ['Drop files here']),
        h.div([h.Key('received-count')], [`count=${String(model.receivedFiles.length)}`]),
        h.div([h.Key('received-names')], [`names=${model.receivedFiles.map(file => file.name).join(',')}`]),
    ]);
};
