import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import { healthResponseContract } from "@/shared/contracts/health.contract";

openApiRegistry.registerPath({
  method: "get",
  path: "/api/health",
  summary: "Check that the platform and its database are working",
  tags: ["system"],
  responses: {
    200: { description: "Everything is up", content: { "application/json": { schema: healthResponseContract } } },
    503: { description: "A dependency is down", content: { "application/json": { schema: healthResponseContract } } },
  },
});
