import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import {
  createSectionRequestContract,
  moveAndDeleteSectionRequestContract,
  moveAndDeleteSectionResponseContract,
  reorderSectionsRequestContract,
  sectionResponseContract,
  sectionsListResponseContract,
  slugCheckQueryContract,
  slugCheckResponseContract,
  updateSectionRequestContract,
} from "@/shared/contracts/sections.contract";
import {
  createTagRequestContract,
  deleteTagResponseContract,
  mergeTagsRequestContract,
  mergeTagsResponseContract,
  listTagsQueryContract,
  suggestTagsQueryContract,
  tagResponseContract,
  tagSuggestionsResponseContract,
  tagsListResponseContract,
  updateTagRequestContract,
} from "@/shared/contracts/tags.contract";

const error = (description: string) => ({ description });
const json = <T extends z.ZodType>(schema: T, description: string) => ({ description, content: { "application/json": { schema } } });
const idParams = z.object({ id: z.uuid() });
const AUTH = { 401: error("UNAUTHENTICATED"), 403: error("PERMISSION_DENIED or BAD_ORIGIN") };

openApiRegistry.registerPath({
  method: "get",
  path: "/api/sections",
  summary: "Live sections in menu order with article counts (taxonomy, draft or viewContent)",
  tags: ["taxonomy"],
  responses: { 200: json(sectionsListResponseContract, "Sections"), ...AUTH },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/sections",
  summary: "Add a section at the end of the menu order (taxonomy)",
  tags: ["taxonomy"],
  request: { body: { content: { "application/json": { schema: createSectionRequestContract } } } },
  responses: {
    201: json(sectionResponseContract, "Section created"),
    ...AUTH,
    409: error("SLUG_TAKEN, SLUG_RESERVED or SECTION_NAME_TAKEN"),
    422: error("VALIDATION_FAILED or INVALID_SLUG"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/sections/{id}",
  summary: "One section with article counts",
  tags: ["taxonomy"],
  request: { params: idParams },
  responses: { 200: json(sectionResponseContract, "Section"), ...AUTH, 404: error("SECTION_NOT_FOUND") },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/sections/{id}",
  summary: "Edit a section; a new slug redirects the old one in both languages (taxonomy)",
  tags: ["taxonomy"],
  request: { params: idParams, body: { content: { "application/json": { schema: updateSectionRequestContract } } } },
  responses: {
    200: json(sectionResponseContract, "Section updated"),
    ...AUTH,
    404: error("SECTION_NOT_FOUND"),
    409: error("SLUG_TAKEN, SLUG_RESERVED or SECTION_NAME_TAKEN"),
    422: error("VALIDATION_FAILED or INVALID_SLUG"),
  },
});

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/sections/{id}",
  summary: "Delete a section with no articles (taxonomy)",
  tags: ["taxonomy"],
  request: { params: idParams },
  responses: { 204: error("Deleted"), ...AUTH, 404: error("SECTION_NOT_FOUND"), 409: error("SECTION_HAS_ARTICLES, counts in meta") },
});

openApiRegistry.registerPath({
  method: "put",
  path: "/api/sections/order",
  summary: "Save the menu order of every live section (taxonomy)",
  tags: ["taxonomy"],
  request: { body: { content: { "application/json": { schema: reorderSectionsRequestContract } } } },
  responses: { 200: json(sectionsListResponseContract, "Sections in the new order"), ...AUTH, 409: error("SECTION_ORDER_STALE"), 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/slugs/check",
  summary: "Whether a section or tag slug can be used (taxonomy or draft)",
  tags: ["taxonomy"],
  request: { query: slugCheckQueryContract },
  responses: { 200: json(slugCheckResponseContract, "Availability"), ...AUTH, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/tags",
  summary: "Live tags, filtered, sorted and paged, with article counts (taxonomy, draft or viewContent)",
  tags: ["taxonomy"],
  request: { query: listTagsQueryContract },
  responses: { 200: json(tagsListResponseContract, "Tags and paging"), ...AUTH, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/tags/suggestions",
  summary: "Existing tags while typing: word-start matches first, then similar names",
  tags: ["taxonomy"],
  request: { query: suggestTagsQueryContract },
  responses: { 200: json(tagSuggestionsResponseContract, "Suggestions"), ...AUTH, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/tags",
  summary: "Add a tag (taxonomy or draft)",
  tags: ["taxonomy"],
  request: { body: { content: { "application/json": { schema: createTagRequestContract } } } },
  responses: {
    201: json(tagResponseContract, "Tag created"),
    ...AUTH,
    409: error("SLUG_TAKEN, SLUG_RESERVED, or TAG_NAME_TAKEN with meta.existingTag"),
    422: error("VALIDATION_FAILED, INVALID_SLUG or INVALID_WIKIDATA_ID"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/tags/{id}",
  summary: "One tag with article counts",
  tags: ["taxonomy"],
  request: { params: idParams },
  responses: { 200: json(tagResponseContract, "Tag"), ...AUTH, 404: error("TAG_NOT_FOUND") },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/tags/{id}",
  summary: "Edit a tag; a new slug redirects the old one in both languages (taxonomy)",
  tags: ["taxonomy"],
  request: { params: idParams, body: { content: { "application/json": { schema: updateTagRequestContract } } } },
  responses: {
    200: json(tagResponseContract, "Tag updated"),
    ...AUTH,
    404: error("TAG_NOT_FOUND"),
    409: error("SLUG_TAKEN, SLUG_RESERVED or TAG_NAME_TAKEN"),
    422: error("VALIDATION_FAILED, INVALID_SLUG or INVALID_WIKIDATA_ID"),
  },
});

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/tags/{id}",
  summary: "Delete a tag and remove it from every article (taxonomy)",
  tags: ["taxonomy"],
  request: { params: idParams },
  responses: { 200: json(deleteTagResponseContract, "How many articles lost the tag"), ...AUTH, 404: error("TAG_NOT_FOUND") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/tags/merge",
  summary: "Merge a tag into another: articles move, the old URL redirects (taxonomy; can't be undone)",
  tags: ["taxonomy"],
  request: { body: { content: { "application/json": { schema: mergeTagsRequestContract } } } },
  responses: { 200: json(mergeTagsResponseContract, "Kept tag and moved article count"), ...AUTH, 404: error("TAG_NOT_FOUND"), 409: error("TAG_MERGE_NOT_ALLOWED"), 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/sections/{id}/move-and-delete",
  summary: "Move every article to another section, delete this one and redirect its page (taxonomy)",
  tags: ["taxonomy"],
  request: { params: idParams, body: { content: { "application/json": { schema: moveAndDeleteSectionRequestContract } } } },
  responses: { 200: json(moveAndDeleteSectionResponseContract, "How many articles moved"), ...AUTH, 404: error("SECTION_NOT_FOUND"), 422: error("VALIDATION_FAILED or INVALID_MOVE_TARGET") },
});
