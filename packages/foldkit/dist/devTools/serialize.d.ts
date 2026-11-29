import type { SerializedCommand, SerializedEntry, SerializedMount } from './protocol.js';
import type { CommandRecord, HistoryEntry, MountRecord } from './store.js';
/**
 * Convert values into the representation DevTools displays. Effect `Chunk`
 * values become arrays, `BigDecimal` values become decimal strings, and
 * `Redacted` values become labeled placeholders. File and Blob metadata becomes
 * plain objects; Dates and URLs become strings.
 *
 * Arrays, records, and Chunk elements are converted recursively. References
 * back to a value being inspected become `[Circular]` instead of being expanded
 * again. Shared values reuse their completed conversion. BigDecimals are
 * formatted without changing their normalization caches.
 *
 * Completed conversions are memoized by input identity so repeated inspection
 * of an immutable snapshot preserves the references used by view memoization.
 */
export declare const toInspectableValue: (value: unknown) => unknown;
/**
 * Convert a runtime `CommandRecord` to its wire shape. Args are wrapped in an
 * `Option` so `None` cleanly distinguishes argless Commands from Commands that
 * happen to have an empty args record. Nested Effect `Redacted` values become
 * their placeholder strings before transmission.
 */
export declare const toSerializedCommand: (command: CommandRecord) => SerializedCommand;
/**
 * Convert a runtime `MountRecord` to its wire shape. Args are wrapped in an
 * `Option` so `None` cleanly distinguishes argless Mounts from Mounts that
 * happen to have an empty args record. Nested Effect `Redacted` values become
 * their placeholder strings before transmission.
 */
export declare const toSerializedMount: (mount: MountRecord) => SerializedMount;
/**
 * Convert a `HistoryEntry` plus its absolute index into the wire-friendly
 * `SerializedEntry` shape. Flattens the diff's `HashSet` path collections to
 * plain string arrays for JSON transmission and runs the message body through
 * `toInspectableValue` so Effect `Redacted` values become placeholders and
 * DOM-class instances become inspectable objects.
 */
export declare const toSerializedEntry: (entry: HistoryEntry, index: number) => SerializedEntry;
//# sourceMappingURL=serialize.d.ts.map