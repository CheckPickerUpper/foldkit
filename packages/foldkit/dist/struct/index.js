import { Struct } from 'effect';
/** Immutably modifies fields of a struct by applying transform functions. Each transformer must return its field's existing type. Wraps Effect's `Struct.evolve` with stricter key checking. */
export const modifyFields = Struct.evolve;
/** Creates a field modifier for a base shape. Use in generic helpers whose Model extends that shape. Transformers are checked against the base shape, and the returned function preserves the Model's subtype and all fields not in the transform. */
export const makeModifyFieldsFor = () => (model, transforms) => 
/* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
Struct.evolve(model, transforms);
