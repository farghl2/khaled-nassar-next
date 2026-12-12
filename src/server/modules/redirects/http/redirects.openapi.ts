import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import { addRedirectRequestContract, listRedirectsQueryContract, redirectContract, updateRedirectRequestContract } from "@/shared/contracts/redirects.contract";

const error = (description: string) => ({ description });
const json = <T extends z.ZodType>(schema: T, description: string) => ({ description, content: { "application/json": { schema } } });
const AUTH = { 401: error("UNAUTHENTICATED"), 403: error("PERMISSION_DENIED (siteSeo) or BAD_ORIGIN") };
const tags = ["redirects"];
const idParams = z.object({ id: z.uuid() });
const PATH_ERRORS = "VALIDATION_FAILED, REDIRECT_LOOP, REDIRECT_SHADOWS_LIVE_PAGE or REDIRECT_PATH_INVALID";

openApiRegistry.registerPath({
  method: "get",
  path: "/api/redirects",
  summary: "Redirects, newest first; search both paths, filter automatic or manual",
  tags,
  request: { query: listRedirectsQueryContract },
  responses: { 200: json(z.array(redirectContract), "Redirects; meta has page, pageSize and total"), ...AUTH, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/redirects",
  summary: "Add a permanent redirect by hand",
  tags,
  request: { body: { content: { "application/json": { schema: addRedirectRequestContract } } } },
  responses: { 201: json(redirectContract, "Added; chains are collapsed"), ...AUTH, 409: error("REDIRECT_DUPLICATE"), 422: error(PATH_ERRORS) },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/redirects/{id}",
  summary: "Change where a redirect goes",
  tags,
  request: { params: idParams, body: { content: { "application/json": { schema: updateRedirectRequestContract } } } },
  responses: { 200: json(redirectContract, "Updated"), ...AUTH, 404: error("REDIRECT_NOT_FOUND"), 422: error(PATH_ERRORS) },
});

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/redirects/{id}",
  summary: "Delete a redirect; the old link stops working",
  tags,
  request: { params: idParams },
  responses: { 204: error("Deleted"), ...AUTH, 404: error("REDIRECT_NOT_FOUND") },
});
