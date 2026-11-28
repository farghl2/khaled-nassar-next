import { SESSION_RULES } from "../domain/session";

/** The session cookie (ADR 007): HttpOnly, SameSite=Lax, Secure except on plain-http localhost. */
export const SESSION_COOKIE = "kn_session";

export function readSessionToken(request: Request): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [name, ...value] = part.trim().split("=");
    if (name === SESSION_COOKIE) return decodeURIComponent(value.join("=")) || null;
  }
  return null;
}

export function sessionCookie(request: Request, token: string, level: "partial" | "full"): string {
  const maxAgeMs = level === "partial" ? SESSION_RULES.partialLifetimeMs : SESSION_RULES.fullLifetimeMs;
  return serialize(request, encodeURIComponent(token), Math.floor(maxAgeMs / 1000));
}

export function clearedSessionCookie(request: Request): string {
  return serialize(request, "", 0);
}

function serialize(request: Request, value: string, maxAgeSeconds: number): string {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${value}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; SameSite=Lax${secure}`;
}
