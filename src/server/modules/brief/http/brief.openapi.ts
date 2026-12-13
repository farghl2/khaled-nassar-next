import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import {
  briefArticleOptionsQueryContract,
  briefArticleOptionsResponseContract,
  briefListResponseContract,
  briefResponseContract,
  createBriefRequestContract,
  listBriefsQueryContract,
  publishBriefRequestContract,
  saveBriefRequestContract,
  scheduleBriefRequestContract,
} from "@/shared/contracts/brief.contract";

const error = (description: string) => ({ description });
const json = <T extends z.ZodType>(schema: T, description: string) => ({ description, content: { "application/json": { schema } } });
const body = <T extends z.ZodType>(schema: T) => ({ body: { content: { "application/json": { schema } } } });
const briefParams = z.object({ id: z.uuid() });
const AUTH = { 401: error("UNAUTHENTICATED"), 403: error("PERMISSION_DENIED or BAD_ORIGIN") };
const CHECKLIST_ERRORS = "ARTICLE_CHECKLIST_INCOMPLETE, ARTICLE_CHECKLIST_RISKY_NOT_CONFIRMED or VALIDATION_FAILED";
const tags = ["brief"];
const BRIEF = "/api/briefs/{id}";

openApiRegistry.registerPath({
  method: "get",
  path: "/api/briefs",
  summary: "Daily briefs for the dashboard, newest day first; due scheduled briefs are settled first (brief)",
  tags,
  request: { query: listBriefsQueryContract },
  responses: { 200: json(briefListResponseContract, "Briefs"), ...AUTH, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/briefs",
  summary: "Start the brief of a language and day (today by default) as an empty draft (brief)",
  tags,
  request: body(createBriefRequestContract),
  responses: { 201: json(briefResponseContract, "Draft created"), ...AUTH, 409: error("BRIEF_EXISTS (meta.id)"), 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/briefs/article-options",
  summary: "Published articles in the language to link from a brief item, with the prefill (brief)",
  tags,
  request: { query: briefArticleOptionsQueryContract },
  responses: { 200: json(briefArticleOptionsResponseContract, "Options"), ...AUTH, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: BRIEF,
  summary: "A brief with its items, audio and, once scheduled or published, the distribution card (brief)",
  tags,
  request: { params: briefParams },
  responses: { 200: json(briefResponseContract, "Brief"), ...AUTH, 404: error("BRIEF_NOT_FOUND") },
});

openApiRegistry.registerPath({
  method: "patch",
  path: BRIEF,
  summary: "Save the item list (in display order) and the audio, from the loaded version (brief)",
  tags,
  request: { params: briefParams, ...body(saveBriefRequestContract) },
  responses: {
    200: json(briefResponseContract, "Saved"),
    ...AUTH,
    404: error("BRIEF_NOT_FOUND"),
    409: error("BRIEF_CHANGED"),
    422: error("BRIEF_ITEM_COUNT, BRIEF_ARTICLE_NOT_PUBLISHED, BRIEF_AUDIO_TOO_LARGE, MEDIA_NOT_FOUND, MEDIA_NOT_READY, MEDIA_TYPE_NOT_ALLOWED or VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "delete",
  path: BRIEF,
  summary: "Delete a draft or a scheduled brief that isn't out yet (brief)",
  tags,
  request: { params: briefParams },
  responses: { 204: error("Deleted"), ...AUTH, 404: error("BRIEF_NOT_FOUND"), 409: error("BRIEF_PUBLISHED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: `${BRIEF}/schedule`,
  summary: "Schedule the brief (default: its day at the usual time) after the short breaking checklist (brief)",
  tags,
  request: { params: briefParams, ...body(scheduleBriefRequestContract) },
  responses: {
    200: json(briefResponseContract, "Scheduled"),
    ...AUTH,
    404: error("BRIEF_NOT_FOUND"),
    409: error("BRIEF_WRONG_STATE"),
    422: error(`BRIEF_ITEM_COUNT, BRIEF_SCHEDULE_INVALID, ${CHECKLIST_ERRORS}`),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: `${BRIEF}/publish`,
  summary: "Publish the brief now after the short breaking checklist (brief)",
  tags,
  request: { params: briefParams, ...body(publishBriefRequestContract) },
  responses: {
    200: json(briefResponseContract, "Published, with the distribution card"),
    ...AUTH,
    404: error("BRIEF_NOT_FOUND"),
    409: error("BRIEF_WRONG_STATE"),
    422: error(`BRIEF_ITEM_COUNT, ${CHECKLIST_ERRORS}`),
  },
});

for (const [action, summary] of [
  ["cancel-schedule", "Take a scheduled brief that isn't out yet back to a draft (brief)"],
  ["unpublish", "Take a published brief off the site, back to a draft (brief)"],
] as const) {
  openApiRegistry.registerPath({
    method: "post",
    path: `${BRIEF}/${action}`,
    summary,
    tags,
    request: { params: briefParams },
    responses: { 200: json(briefResponseContract, "Done"), ...AUTH, 404: error("BRIEF_NOT_FOUND"), 409: error("BRIEF_WRONG_STATE") },
  });
}
