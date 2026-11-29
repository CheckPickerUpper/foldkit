import { Context } from 'effect';
declare const DialogRuntime_base: Context.ServiceClass<DialogRuntime, "@foldkit/DialogRuntime", {
    readonly isActive: () => boolean;
    readonly register: (id: string) => void;
    readonly unregister: (id: string) => void;
}>;
/** Tracks dialog ownership and admission for one running application. */
export declare class DialogRuntime extends DialogRuntime_base {
}
export {};
//# sourceMappingURL=dialogRuntime.d.ts.map