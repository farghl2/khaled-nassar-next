import { unstable_rethrow } from "next/navigation";
import { ZodError, z } from "zod";
import {
  ApplicationError,
  ForbiddenError,
  LockedError,
  RateLimitedError,
  type ErrorKind,
} from "@/server/platform/errors/application-errors";
import { jsonError } from "./api-responses";

const STATUS_BY_KIND: Record<ErrorKind, number> = {
  invalid: 422,
  not_found: 404,
  conflict: 409,
  permission_denied: 403,
  unavailable: 503,
  unauthenticated: 401,
  locked: 423,
  rate_limited: 429,
  unsupported_media_type: 415,
  payload_too_large: 413,
};

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export type HandleRouteOptions = {
  /** Origins allowed besides the request's own, e.g. the public site URL when running behind a proxy. */
  allowedOrigins?: readonly string[];
};

/**
 * Wraps every route handler: checks the Origin of writes, runs the handler, and turns thrown
 * errors into the error envelope. Route handlers never build error responses by hand.
 * Pass the request for any route that changes data, so cross-site writes are refused (ADR 007).
 */
export async function handleRoute(
  run: () => Promise<Response>,
  request?: Request,
  options: HandleRouteOptions = {},
): Promise<Response> {
  try {
    if (request) assertSameOrigin(request, options.allowedOrigins ?? siteOrigins());
    return await run();
  } catch (error: unknown) {
    // Next.js signals prerender bail-outs, redirects and notFound by throwing; those must reach Next.js.
    unstable_rethrow(error);
    return errorResponse(error);
  }
}

/** The public site URL, for when the app runs behind a proxy and sees an internal host. */
function siteOrigins(): string[] {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  return site ? [site] : [];
}

function assertSameOrigin(request: Request, allowedOrigins: readonly string[]): void {
  if (READ_METHODS.has(request.method)) return;
  const origin = request.headers.get("Origin");
  const allowed = new Set([new URL(request.url).origin, ...allowedOrigins.map((url) => new URL(url).origin)]);
  if (!origin || !allowed.has(origin)) {
    throw new ForbiddenError("BAD_ORIGIN", "This request came from another site");
  }
}

function errorResponse(error: unknown): Response {
  if (error instanceof ZodError) {
    const { fieldErrors } = z.flattenError(error);
    return jsonError(422, "VALIDATION_FAILED", "Some fields are not valid", fieldErrors as Record<string, string[]>);
  }
  if (error instanceof ApplicationError) {
    const response = jsonError(STATUS_BY_KIND[error.kind], error.code, error.message, error.fieldErrors, error.meta);
    if (error instanceof LockedError || error instanceof RateLimitedError) {
      response.headers.set("Retry-After", String(Math.ceil(error.retryAfterSeconds)));
    }
    return response;
  }
  console.error("Unexpected error in route handler", error);
  return jsonError(500, "INTERNAL_ERROR", "Something went wrong");
}
