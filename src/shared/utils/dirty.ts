/** Returns only the fields of `values` that differ from `initial`, for PATCH requests (CLAUDE.md Rule 6). */
export function getChangedFields<TValues extends Record<string, unknown>>(initial: TValues, values: TValues): Partial<TValues> {
  const changed: Partial<TValues> = {};
  for (const key of Object.keys(values) as (keyof TValues)[]) {
    if (JSON.stringify(values[key]) !== JSON.stringify(initial[key])) changed[key] = values[key];
  }
  return changed;
}

export function hasChanges<TValues extends Record<string, unknown>>(initial: TValues, values: TValues): boolean {
  return Object.keys(getChangedFields(initial, values)).length > 0;
}
