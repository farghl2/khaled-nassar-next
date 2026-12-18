import { PayloadTooLargeError, UnsupportedMediaTypeError } from "@/server/platform/errors/application-errors";

/** Helpers for routes readers call without a session (spec 09 §3.6). */

/** Public form bodies are small: the longest field is a 5,000-character message. */
export const PUBLIC_BODY_LIMIT_BYTES = 16 * 1024;

/**
 * Check 2 of spec 09 §3.6: JSON only, at most 16 KB. Reads the body as text first, so a huge body is refused
 * without parsing it. A body that isn't valid JSON gives `{}`, which then fails the contract (422).
 */
export async function readPublicJson(request: Request, limitBytes = PUBLIC_BODY_LIMIT_BYTES): Promise<unknown> {
  const type = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json") throw new UnsupportedMediaTypeError();
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > limitBytes) throw new PayloadTooLargeError();
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > limitBytes) throw new PayloadTooLargeError();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return {};
  }
}

/** The reader's IP as the host reports it; used only to make a hashed rate-limit key, never stored. */
export function clientIpOf(request: Request): string | null {
  return clientIpFromHeaders(request.headers);
}

/** The same, from request headers alone (server components get headers, not the request). */
export function clientIpFromHeaders(headers: Pick<Headers, "get">): string | null {
  const forwardedFor = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwardedFor || headers.get("x-real-ip") || null;
}

/** Staff browsers send the session cookie on public pages too (Path=/); its value is never read here. */
export const STAFF_SESSION_COOKIE = "kn_session";

export function hasStaffSessionCookie(cookieHeader: string | null | undefined): boolean {
  return (cookieHeader ?? "").split(";").some((part) => part.trim().startsWith(`${STAFF_SESSION_COOKIE}=`));
}
