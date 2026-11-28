import { OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";

/**
 * Every API route registers itself here with its zod contracts (ADR 002).
 * /api/openapi.json is generated from this registry; the dashboard types come from that document.
 */
export const openApiRegistry = new OpenAPIRegistry();

export function buildOpenApiDocument() {
  return new OpenApiGeneratorV31(openApiRegistry.definitions).generateDocument({
    openapi: "3.1.0",
    info: { title: "Latest News with Khaled Nassar API", version: "0.1.0" },
    servers: [{ url: "/" }],
  });
}
