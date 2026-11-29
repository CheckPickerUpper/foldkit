import { brandViewResult as __foldkitBrandViewResult } from 'foldkit/brand'
import { Function, Option } from 'effect';
export const when = Function.dual(2, (condition, value) => __foldkitBrandViewResult((Option.liftPredicate(value, () => __foldkitBrandViewResult((condition), "@foldkit/devtools/internal/optionExtensions.js#anonymous~2"))), "@foldkit/devtools/internal/optionExtensions.js#anonymous"));
