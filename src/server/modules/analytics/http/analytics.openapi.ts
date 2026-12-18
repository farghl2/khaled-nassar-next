import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import { recordArticleViewRequestContract } from "@/shared/contracts/analytics.contract";

openApiRegistry.registerPath({
  method: "post",
  path: "/api/public/views",
  summary: "Count one article view for the platform counter (no session, no cookie, no reader data). Always 204",
  tags: ["public"],
  request: { body: { content: { "application/json": { schema: recordArticleViewRequestContract } } } },
  responses: {
    204: { description: "Received (counted, or skipped for bots, staff and unknown ids)" },
    403: { description: "BAD_ORIGIN" },
    413: { description: "PAYLOAD_TOO_LARGE" },
    415: { description: "UNSUPPORTED_MEDIA_TYPE" },
    422: { description: "VALIDATION_FAILED" },
  },
});
