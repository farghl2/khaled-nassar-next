/** Deep equality for settings values (plain JSON: strings, numbers, booleans, null, arrays, objects). */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((key) => Object.hasOwn(b, key) && sameValue((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
}

/** A kept draft (A-FORM-01) is only used when it was made from the version the server still has. */
export type KeptDraft<Value> = { version: number; value: Value };

export function usableDraft<Value>(draft: KeptDraft<Value> | null, serverVersion: number, serverValue: Value): Value | null {
  if (!draft || draft.version !== serverVersion) return null;
  return sameValue(draft.value, serverValue) ? null : draft.value;
}
