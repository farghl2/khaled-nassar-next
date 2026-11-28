const SECRET_KEY = /password|token|secret|hash|backup.?codes?|otp|^code$/i;

/** Copies audit details with every secret-looking value replaced, at any depth. */
export function redactSecrets(details: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(details).map(([key, value]) => [key, SECRET_KEY.test(key) ? "[redacted]" : redactValue(value)]),
  );
}

function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactValue);
  if (value !== null && typeof value === "object" && !(value instanceof Date)) {
    return redactSecrets(value as Record<string, unknown>);
  }
  return value;
}
