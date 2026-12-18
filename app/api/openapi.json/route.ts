import "@/server/modules/health";
import "@/server/modules/access";
import "@/server/modules/media";
import "@/server/modules/articles";
import "@/server/modules/taxonomy";
import "@/server/modules/story-files";
import "@/server/modules/brief";
import "@/server/modules/live";
import "@/server/modules/redirects";
import "@/server/modules/site-settings";
import "@/server/modules/readers";
import "@/server/modules/analytics";
import "@/server/modules/works";
import { buildOpenApiDocument } from "@/server/platform/openapi/openapi-registry";

/** The API contract, generated from the registered routes (ADR 002). */
export function GET(): Response {
  return Response.json(buildOpenApiDocument());
}
