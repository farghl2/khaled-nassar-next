import { OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";

/**
 * Every API route registers itself here with its zod contracts (ADR 002).
 * /api/openapi.json is generated from this registry; the dashboard types come from that document.
 */
export const openApiRegistry = new OpenAPIRegistry();

function sortRecord<T>(record: Record<string, T> | undefined): Record<string, T> | undefined {
  if (!record) return record;
  return Object.fromEntries(
    Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
}

export function buildOpenApiDocument() {
  const doc = new OpenApiGeneratorV31(openApiRegistry.definitions).generateDocument({
    openapi: "3.1.0",
    info: { title: "Latest News with Khaled Nassar API", version: "0.1.0" },
    servers: [{ url: "/" }],
  });

  return {
    ...doc,
    paths: sortRecord(doc.paths),
    components: doc.components
      ? {
          ...doc.components,
          schemas: sortRecord(doc.components.schemas),
        }
      : doc.components,
  };
}
