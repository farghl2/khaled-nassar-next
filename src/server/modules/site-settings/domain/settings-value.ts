import type { SettingsGroup, SettingsValue } from "./settings-group";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Deep equality of JSON values. Key order doesn't matter; list order does. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, index) => sameValue(item, b[index]));
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((key) => sameValue(a[key], b[key]));
  }
  return false;
}

/**
 * A stored value read against today's group (spec 08 §3.1): a missing row gives the default,
 * unknown fields are dropped and fields added since the save take their default. Reading never fails.
 */
export function normaliseValue<Value extends SettingsValue>(group: SettingsGroup<Value>, stored: unknown): Value {
  const result: SettingsValue = { ...group.defaults };
  if (isPlainObject(stored)) {
    for (const field of Object.keys(group.defaults)) {
      if (field in stored && stored[field] !== undefined) result[field] = stored[field];
    }
  }
  return group.normalise ? group.normalise(result as Value) : (result as Value);
}

/** The top-level fields whose value differs. A list is one field. */
export function changedPaths(before: SettingsValue, after: SettingsValue): string[] {
  const fields = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...fields].filter((field) => !sameValue(before[field], after[field]));
}

/**
 * Field-level restore (spec 08 §2.2): the current value with only the entry's changed fields put back
 * to what they were before it. Later changes to other fields stay.
 */
export function restoredValue<Value extends SettingsValue>(current: Value, entry: { changedPaths: readonly string[]; before: SettingsValue }): Value {
  const restored: SettingsValue = { ...current };
  for (const field of entry.changedPaths) {
    if (field in current) restored[field] = entry.before[field];
  }
  return restored as Value;
}

/** Only the given fields of a value, for the history detail. */
export function pickFields(value: SettingsValue, fields: readonly string[]): SettingsValue {
  return Object.fromEntries(fields.filter((field) => field in value).map((field) => [field, value[field]]));
}
