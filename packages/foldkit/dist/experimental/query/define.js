import { Predicate } from 'effect';
import { defineKeyedQuery, } from './keyedQuery.js';
import { defineQuery } from './query.js';
const isKeyedQueryConfig = (config) => Predicate.hasProperty(config, 'args');
export function define(config) {
    if (isKeyedQueryConfig(config)) {
        return defineKeyedQuery(config);
    }
    return defineQuery(config);
}
