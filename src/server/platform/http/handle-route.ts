import { ZodError, z } from "zod";
import { ApplicationError, type ErrorKind } from "@/server/platform/errors/application-errors";
import { jsonError } from "./api-responses";

const STATUS_BY_KIND: Record<ErrorKind, number> = {
  invalid: 422,
  not_found: 404,
  conflict: 409,
  permission_denied: 403,
  unavailable: 503,
};

/**
 * Wraps every route handler: runs it and turns thrown errors into the error envelope.
 * Route handlers never build error responses by hand.
 */
export async function handleRoute(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      const { fieldErrors } = z.flattenError(error);
      return jsonError(422, "VALIDATION_FAILED", "Some fields are not valid", fieldErrors as Record<string, string[]>);
    }
    if (error instanceof ApplicationError) {
      return jsonError(STATUS_BY_KIND[error.kind], error.code, error.message, error.fieldErrors);
    }
    console.error("Unexpected error in route handler", error);
    return jsonError(500, "INTERNAL_ERROR", "Something went wrong");
  }
}
