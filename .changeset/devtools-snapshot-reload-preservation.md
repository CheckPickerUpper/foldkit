---
'foldkit': minor
'@foldkit/devtools': patch
'@foldkit/vite-plugin': minor
---

Fix an unhandled `SchemaError: Expected JSON value at ["maybeInspectedModel"]["value"]` when a development reload happens while DevTools inspects a Model. The DevTools overlay is a Foldkit program, and the runtime preserves its Model across a reload by encoding it as JSON. The overlay held the inspected Model and Message in their decoded form, so a Model containing an `Option`, `HashMap`, `Date`, or any other value without a JSON form failed to encode. When the Model changed within the preserve debounce window before the reload, the failure escaped Vite's `vite:beforeFullReload` listener, and Vite skipped the page reload it was about to perform.

The overlay's inspected snapshots now encode as `null` and restore as no snapshot. After a reload, an overlay that follows the latest entry inspects it again as soon as it receives the store state, so a reload with DevTools open shows the restored Model and reports no error.

A Model whose Schema cannot encode it as JSON no longer throws during preservation, and the reload proceeds. The runtime sends a `foldkit:discard-model` message, and `@foldkit/vite-plugin` drops the Model it preserved earlier for that runtime. The reload then starts that runtime from `init`, rather than restoring an older Model that the application had already moved past. The runtime logs a `[foldkit]` warning naming the runtime id, saying the reload starts it from `init`, and giving the Schema issue with its path, alongside a `PreservedModelEncodeFailed` value that also records whether the encode ran for a reload.

`foldkit/model-preservation` exports the new `DiscardModelMessage` Schema, and `@foldkit/vite-plugin` now requires Foldkit 0.172.0 or newer for it. Upgrade the two packages together.
