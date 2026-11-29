import { Effect, Schema } from 'effect';
export declare const preserveModel: (id: string, encodedModel: unknown, isReloadFlush: boolean) => void;
export declare const discardPreservedModel: (id: string) => void;
declare const PreservedModelEncodeFailed_base: new <A extends Record<string, any> = {}>(args: import("effect/Types").VoidIfEmpty<{ readonly [P in keyof A as P extends "_tag" ? never : P]: A[P]; }>) => import("effect/Cause").YieldableError & {
    readonly _tag: "PreservedModelEncodeFailed";
} & Readonly<A>;
/**
 * The Model Schema of runtime `runtimeId` could not encode its current Model
 * as JSON, so the runtime asked the plugin to drop the Model it preserved
 * earlier. `isReloadFlush` is `true` when the encode ran on
 * `vite:beforeFullReload` and `false` for a debounced preserve. `cause` holds
 * the Schema issue and the path to the value that failed.
 */
export declare class PreservedModelEncodeFailed extends PreservedModelEncodeFailed_base<Readonly<{
    runtimeId: string;
    isReloadFlush: boolean;
    cause: Schema.SchemaError;
}>> {
}
export declare const warnPreservedModelEncodeFailed: (failure: PreservedModelEncodeFailed) => void;
export declare const resolvePreservedModel: (runtimeId: string) => Effect.Effect<unknown>;
export {};
//# sourceMappingURL=modelPreservationBridge.d.ts.map