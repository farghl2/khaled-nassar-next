import "@/server/modules/health";
import { buildOpenApiDocument } from "@/server/platform/openapi/openapi-registry";

/** The API contract, generated from the registered routes (ADR 002). */
export function GET(): Response {
  return Response.json(buildOpenApiDocument());
}
