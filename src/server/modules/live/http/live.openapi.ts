import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import {
  editLiveUpdateRequestContract,
  endLiveRequestContract,
  listLiveQueryContract,
  liveConsoleQueryContract,
  liveConsoleResponseContract,
  liveCoverageResponseContract,
  liveListResponseContract,
  liveParamsContract,
  liveUpdateParamsContract,
  liveUpdateResponseContract,
  postLiveUpdateRequestContract,
  publicLiveParamsContract,
  publicLiveQueryContract,
  publicLiveResponseContract,
  publicLiveUpdatesQueryContract,
  publicLiveUpdatesResponseContract,
  startLiveRequestContract,
  updateLiveRequestContract,
} from "@/shared/contracts/live.contract";

const error = (description: string) => ({ description });
const json = <T extends z.ZodType>(schema: T, description: string) => ({ description, content: { "application/json": { schema } } });
const body = <T extends z.ZodType>(schema: T) => ({ body: { content: { "application/json": { schema } } } });
const AUTH = { 401: error("UNAUTHENTICATED"), 403: error("PERMISSION_DENIED or BAD_ORIGIN") };
const tags = ["live"];

openApiRegistry.registerPath({
  method: "get",
  path: "/api/live",
  summary: "Live coverages, newest start first, with update counts (live)",
  tags,
  request: { query: listLiveQueryContract },
  responses: { 200: json(liveListResponseContract, "Coverages"), ...AUTH, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/live",
  summary: "Start live coverage: public at once; optionally point the breaking banner here (live; banner needs breaking)",
  tags,
  request: body(startLiveRequestContract),
  responses: { 201: json(liveCoverageResponseContract, "The coverage is live"), ...AUTH, 409: error("LIVE_SLUG_TAKEN (meta.suggestion)"), 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/live/{id}",
  summary: "The coverage console: the coverage and its updates, newest first, 50 at a time (live)",
  tags,
  request: { params: liveParamsContract, query: liveConsoleQueryContract },
  responses: { 200: json(liveConsoleResponseContract, "The coverage"), ...AUTH, 404: error("LIVE_NOT_FOUND"), 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/live/{id}",
  summary: "Edit the title and/or pinned summary (live)",
  tags,
  request: { params: liveParamsContract, ...body(updateLiveRequestContract) },
  responses: { 200: json(liveCoverageResponseContract, "Saved"), ...AUTH, 404: error("LIVE_NOT_FOUND"), 409: error("LIVE_ENDED"), 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/live/{id}/end",
  summary: "End coverage; hides a banner pointing here unless hideBanner is false (live; hiding needs breaking)",
  tags,
  request: { params: liveParamsContract, ...body(endLiveRequestContract) },
  responses: { 200: json(liveCoverageResponseContract, "Ended"), ...AUTH, 404: error("LIVE_NOT_FOUND"), 409: error("LIVE_ENDED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/live/{id}/updates",
  summary: "Post an update; the same clientId again returns the first update with 200 (live)",
  tags,
  request: { params: liveParamsContract, ...body(postLiveUpdateRequestContract) },
  responses: {
    200: json(liveUpdateResponseContract, "Already posted with this clientId"),
    201: json(liveUpdateResponseContract, "Posted"),
    ...AUTH,
    404: error("LIVE_NOT_FOUND"),
    409: error("LIVE_ENDED"),
    422: error("MEDIA_NOT_FOUND, MEDIA_NOT_READY, MEDIA_TYPE_NOT_ALLOWED or VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/live/{id}/updates/{updateId}",
  summary: "Edit an update: text, photo (null removes it) and the key mark (live)",
  tags,
  request: { params: liveUpdateParamsContract, ...body(editLiveUpdateRequestContract) },
  responses: { 200: json(liveUpdateResponseContract, "Saved"), ...AUTH, 404: error("LIVE_NOT_FOUND or LIVE_UPDATE_NOT_FOUND"), 409: error("LIVE_ENDED"), 422: error("VALIDATION_FAILED or MEDIA_*") },
});

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/live/{id}/updates/{updateId}",
  summary: "Delete an update while the coverage is live (live)",
  tags,
  request: { params: liveUpdateParamsContract },
  responses: { 204: error("Deleted"), ...AUTH, 404: error("LIVE_NOT_FOUND or LIVE_UPDATE_NOT_FOUND"), 409: error("LIVE_ENDED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/public/live/{slug}",
  summary: "Public live page data (latest 50 updates) with ETag; 304 for a matching If-None-Match; CDN-cached 10 s (no session)",
  tags,
  request: { params: publicLiveParamsContract, query: publicLiveQueryContract },
  responses: { 200: json(publicLiveResponseContract, "The coverage"), 304: error("Not modified"), 404: error("LIVE_NOT_FOUND"), 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/public/live/{slug}/updates",
  summary: "Older updates for See more, before an update id (no session)",
  tags,
  request: { params: publicLiveParamsContract, query: publicLiveUpdatesQueryContract },
  responses: { 200: json(publicLiveUpdatesResponseContract, "Older updates"), 404: error("LIVE_NOT_FOUND"), 422: error("VALIDATION_FAILED") },
});
