import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import { googleConnectionContract, googleTestResultContract, saveGoogleKeyRequestContract } from "@/shared/contracts/google-connection.contract";

const error = (description: string) => ({ description });
const json = <T extends z.ZodType>(schema: T, description: string) => ({ description, content: { "application/json": { schema } } });
const AUTH = { 401: error("UNAUTHENTICATED"), 403: error("PERMISSION_DENIED or BAD_ORIGIN") };
const tags = ["site-settings"];

openApiRegistry.registerPath({
  method: "get",
  path: "/api/settings/integrations/google",
  summary: "The Google connection: ids, the key's public facts, last test and sync; never the key (siteIntegrations)",
  tags,
  responses: { 200: json(googleConnectionContract, "Connection"), ...AUTH },
});

openApiRegistry.registerPath({
  method: "put",
  path: "/api/settings/integrations/google/key",
  summary: "Upload or replace the service account key; a replacement for a working key must pass the test (siteIntegrations)",
  tags,
  request: { body: { content: { "application/json": { schema: saveGoogleKeyRequestContract } } } },
  responses: { 200: json(googleConnectionContract, "Saved"), 422: error("VALIDATION_FAILED, GOOGLE_KEY_INVALID or GOOGLE_KEY_REJECTED (meta.result)"), ...AUTH },
});

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/settings/integrations/google/key",
  summary: "Remove the service account key (siteIntegrations)",
  tags,
  responses: { 204: error("Removed"), ...AUTH },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/settings/integrations/google/test",
  summary: "Test GA4 data, the custom dimensions and Search Console with the stored key (siteIntegrations)",
  tags,
  responses: { 200: json(googleTestResultContract, "Result per check"), 409: error("GOOGLE_NOT_CONFIGURED (meta.missing)"), ...AUTH },
});
