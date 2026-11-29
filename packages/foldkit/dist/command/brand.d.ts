/** Type-level brand for CommandDefinition values. */
export declare const CommandDefinitionTypeId: unique symbol;
/** Type-level brand for CommandDefinition values. */
export type CommandDefinitionTypeId = typeof CommandDefinitionTypeId;
/** @internal Stamps a callable Definition with its Command name and the
 *  {@link CommandDefinitionTypeId} brand, so `Story`/`Scene` matchers and the
 *  runtime recognise it. Internal to the Command module. */
export declare const brandAsDefinition: (definition: unknown, name: string) => void;
//# sourceMappingURL=brand.d.ts.map