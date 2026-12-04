import "@/server/modules/health";
import "@/server/modules/access";
import "@/server/modules/media";
import "@/server/modules/articles";
import "@/server/modules/taxonomy";
import { buildOpenApiDocument } from "@/server/platform/openapi/openapi-registry";

/** The API contract, generated from the registered routes (ADR 002). */
export function GET(): Response {
  return Response.json(buildOpenApiDocument());
}
