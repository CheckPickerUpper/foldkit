import { Data, Effect, Exit, Function, Schema, pipe } from 'effect'

import {
  DiscardModelMessage,
  PreserveModelMessage,
  RequestModelMessage,
  RestoreModelMessage,
} from './modelPreservation.js'

const encodePreserveModelMessage =
  Schema.encodeUnknownSync(PreserveModelMessage)
const encodeDiscardModelMessage = Schema.encodeUnknownSync(DiscardModelMessage)
const encodeRequestModelMessage = Schema.encodeUnknownSync(RequestModelMessage)
const decodeRestoreModelMessage = Schema.decodeUnknownExit(RestoreModelMessage)

export const preserveModel = (
  id: string,
  encodedModel: unknown,
  isReloadFlush: boolean,
): void => {
  if (import.meta.hot) {
    import.meta.hot.send(
      'foldkit:preserve-model',
      encodePreserveModelMessage(
        PreserveModelMessage.make({ id, model: encodedModel, isReloadFlush }),
      ),
    )
  }
}

export const discardPreservedModel = (id: string): void => {
  if (import.meta.hot) {
    import.meta.hot.send(
      'foldkit:discard-model',
      encodeDiscardModelMessage(DiscardModelMessage.make({ id })),
    )
  }
}

/**
 * The Model Schema of runtime `runtimeId` could not encode its current Model
 * as JSON, so the runtime asked the plugin to drop the Model it preserved
 * earlier. `isReloadFlush` is `true` when the encode ran on
 * `vite:beforeFullReload` and `false` for a debounced preserve. `cause` holds
 * the Schema issue and the path to the value that failed.
 */
export class PreservedModelEncodeFailed extends Data.TaggedError(
  'PreservedModelEncodeFailed',
)<
  Readonly<{
    runtimeId: string
    isReloadFlush: boolean
    cause: Schema.SchemaError
  }>
> {}

export const warnPreservedModelEncodeFailed = (
  failure: PreservedModelEncodeFailed,
): void => {
  console.warn(
    `[foldkit] Discarded the preserved Model of runtime "${failure.runtimeId}", because its Model Schema cannot encode the current Model as JSON. Until the Model encodes again, a reload starts this runtime from init: ${failure.cause.message}`,
    failure,
  )
}

const PLUGIN_RESPONSE_TIMEOUT_MS = 500

// NOTE: asks @foldkit/vite-plugin for a model preserved across the last
// reload. The plugin only serves a model whose preservation was flushed by a
// reload, so a host-driven dispose-then-embed remount initializes fresh while
// a code reload restores state.
export const resolvePreservedModel = (
  runtimeId: string,
): Effect.Effect<unknown> => {
  const hot = import.meta.hot
  if (!hot) {
    return Effect.succeed(undefined)
  }

  return pipe(
    Effect.callback<unknown>(resume => {
      const handler = (message: unknown): void => {
        Exit.match(decodeRestoreModelMessage(message), {
          onFailure: Function.constVoid,
          onSuccess: ({ id, model }) => {
            if (id === runtimeId) {
              hot.off('foldkit:restore-model', handler)
              resume(Effect.succeed(model))
            }
          },
        })
      }
      hot.on('foldkit:restore-model', handler)
      hot.send(
        'foldkit:request-model',
        encodeRequestModelMessage(RequestModelMessage.make({ id: runtimeId })),
      )
      return Effect.sync(() => hot.off('foldkit:restore-model', handler))
    }),
    Effect.timeout(PLUGIN_RESPONSE_TIMEOUT_MS),
    Effect.catchTag('TimeoutError', () => {
      console.warn(
        '[foldkit] No response from @foldkit/vite-plugin. Add it to your vite.config.ts for Model preservation across reloads:\n\n' +
          "  import { foldkit } from '@foldkit/vite-plugin'\n\n" +
          '  export default defineConfig({ plugins: [foldkit()] })\n\n' +
          'Starting without Model preservation.',
      )
      return Effect.succeed(undefined)
    }),
  )
}
