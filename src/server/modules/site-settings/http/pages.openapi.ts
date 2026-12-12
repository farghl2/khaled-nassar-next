import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import {
  createPageRequestContract,
  listPageRevisionsQueryContract,
  pageContract,
  pageRevisionContract,
  pageRowContract,
  updatePageRequestContract,
} from "@/shared/contracts/pages.contract";

const error = (description: string) => ({ description });
const json = <T extends z.ZodType>(schema: T, description: string) => ({ description, content: { "application/json": { schema } } });
const body = <T extends z.ZodType>(schema: T) => ({ body: { content: { "application/json": { schema } } } });
const AUTH = { 401: error("UNAUTHENTICATED"), 403: error("PERMISSION_DENIED or BAD_ORIGIN") };
const tags = ["pages"];
const pageParams = z.object({ id: z.uuid() });
const revisionParams = z.object({ id: z.uuid(), revisionId: z.uuid() });

openApiRegistry.registerPath({
  method: "get",
  path: "/api/pages",
  summary: "Static pages, built-in kinds first (sitePages)",
  tags,
  responses: { 200: json(z.array(pageRowContract), "Live pages"), ...AUTH },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/pages",
  summary: "Create a custom page as a draft (sitePages)",
  tags,
  request: body(createPageRequestContract),
  responses: { 201: json(pageContract, "Created"), ...AUTH, 409: error("PAGE_SLUG_TAKEN or SLUG_RESERVED"), 422: error("VALIDATION_FAILED or PAGE_SLUG_INVALID") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/pages/{id}",
  summary: "A page's working copy and what readers see (sitePages)",
  tags,
  request: { params: pageParams },
  responses: { 200: json(pageContract, "Page"), ...AUTH, 404: error("PAGE_NOT_FOUND") },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/pages/{id}",
  summary: "Save the working copy; readers keep the published copy (sitePages)",
  tags,
  request: { params: pageParams, ...body(updatePageRequestContract) },
  responses: { 200: json(pageContract, "Saved"), ...AUTH, 404: error("PAGE_NOT_FOUND"), 409: error("PAGE_SLUG_TAKEN or SLUG_RESERVED"), 422: error("VALIDATION_FAILED, PAGE_SLUG_INVALID or PAGE_BLOCK_NOT_ALLOWED") },
});

for (const [action, summary] of [
  ["publish", "Publish the working copy in both languages; an old slug redirects to the new one (sitePages)"],
  ["unpublish", "Take a page off the site; refused for the required pages (sitePages)"],
] as const) {
  openApiRegistry.registerPath({
    method: "post",
    path: `/api/pages/{id}/${action}`,
    summary,
    tags,
    request: { params: pageParams },
    responses: { 200: json(pageContract, "Page"), ...AUTH, 404: error("PAGE_NOT_FOUND"), 409: error("PAGE_REQUIRED"), 422: error("PAGE_INCOMPLETE") },
  });
}

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/pages/{id}",
  summary: "Delete a custom page; its slug stays reserved (sitePages)",
  tags,
  request: { params: pageParams },
  responses: { 204: error("Deleted"), ...AUTH, 404: error("PAGE_NOT_FOUND"), 409: error("PAGE_REQUIRED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/pages/{id}/revisions",
  summary: "A page's publishes, unpublishes and restores, newest first (sitePages)",
  tags,
  request: { params: pageParams, query: listPageRevisionsQueryContract },
  responses: { 200: json(z.array(pageRevisionContract), "Revisions; meta has page, pageSize and total"), ...AUTH, 404: error("PAGE_NOT_FOUND") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/pages/{id}/revisions/{revisionId}/restore",
  summary: "Put a revision back in the working copy, and publish it again if the page is public (sitePages)",
  tags,
  request: { params: revisionParams },
  responses: { 200: json(pageContract, "Restored"), ...AUTH, 404: error("PAGE_NOT_FOUND or PAGE_REVISION_NOT_FOUND"), 409: error("PAGE_SLUG_TAKEN or SLUG_RESERVED") },
});
