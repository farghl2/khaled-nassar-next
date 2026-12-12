/** One value read at most once per `ttlMs`; a failed read gives `fallback` and is retried next time. */
export function createRememberedValue<Value>(load: () => Promise<Value>, options: { ttlMs: number; fallback: Value; now?: () => number }) {
  const now = options.now ?? Date.now;
  let remembered: { value: Value; expiresAt: number } | null = null;
  return async function read(): Promise<Value> {
    if (remembered && remembered.expiresAt > now()) return remembered.value;
    try {
      const value = await load();
      remembered = { value, expiresAt: now() + options.ttlMs };
      return value;
    } catch (error: unknown) {
      console.warn("Reading a remembered value failed; using the fallback", { error });
      return options.fallback;
    }
  };
}
