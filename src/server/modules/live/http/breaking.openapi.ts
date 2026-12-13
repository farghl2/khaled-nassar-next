import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import {
  breakingAlertResponseContract,
  breakingArticleOptionsQueryContract,
  breakingArticleOptionsResponseContract,
  breakingListResponseContract,
  breakingParamsContract,
  changeBreakingRequestContract,
  currentBreakingQueryContract,
  currentBreakingResponseContract,
  listBreakingQueryContract,
  publicBreakingQueryContract,
  publicBreakingResponseContract,
  showBreakingRequestContract,
} from "@/shared/contracts/breaking.contract";

const error = (description: string) => ({ description });
const json = <T extends z.ZodType>(schema: T, description: string) => ({ description, content: { "application/json": { schema } } });
const body = <T extends z.ZodType>(schema: T) => ({ body: { content: { "application/json": { schema } } } });
const AUTH = { 401: error("UNAUTHENTICATED"), 403: error("PERMISSION_DENIED or BAD_ORIGIN") };
const tags = ["breaking"];

openApiRegistry.registerPath({
  method: "get",
  path: "/api/breaking/current",
  summary: "The breaking banner on now in a language, with headline, link and end; null when none (breaking or publish)",
  tags,
  request: { query: currentBreakingQueryContract },
  responses: { 200: json(currentBreakingResponseContract, "The banner, or null"), ...AUTH, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/breaking",
  summary: "Every breaking banner, newest first, ended ones included (breaking)",
  tags,
  request: { query: listBreakingQueryContract },
  responses: { 200: json(breakingListResponseContract, "Banners"), ...AUTH, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/breaking",
  summary: "Show the banner for a breaking article and/or a live coverage, for 1–24 hours or until a time (breaking)",
  tags,
  request: body(showBreakingRequestContract),
  responses: {
    201: json(breakingAlertResponseContract, "The banner is on"),
    ...AUTH,
    409: error("BREAKING_ACTIVE (meta.current): send replaceCurrent to replace it"),
    422: error("BREAKING_TARGET_INVALID, BREAKING_DURATION_INVALID or VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/breaking/article-options",
  summary: "Breaking articles published in the language, newest first, for Show banner (breaking)",
  tags,
  request: { query: breakingArticleOptionsQueryContract },
  responses: { 200: json(breakingArticleOptionsResponseContract, "Articles"), ...AUTH, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/breaking/{id}",
  summary: "Change an active banner's end, or point it to a live coverage (breaking)",
  tags,
  request: { params: breakingParamsContract, ...body(changeBreakingRequestContract) },
  responses: {
    200: json(breakingAlertResponseContract, "The banner"),
    ...AUTH,
    404: error("BREAKING_NOT_FOUND"),
    409: error("BREAKING_NOT_ACTIVE"),
    422: error("BREAKING_TARGET_INVALID, BREAKING_DURATION_INVALID or VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/breaking/{id}/hide",
  summary: "Hide the banner now (breaking)",
  tags,
  request: { params: breakingParamsContract },
  responses: { 200: json(breakingAlertResponseContract, "The banner, ended"), ...AUTH, 404: error("BREAKING_NOT_FOUND"), 409: error("BREAKING_NOT_ACTIVE") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/public/breaking",
  summary: "The banner readers see in a language, or null. No session. Cache-Control: public, s-maxage=15, stale-while-revalidate=45",
  tags,
  request: { query: publicBreakingQueryContract },
  responses: { 200: json(publicBreakingResponseContract, "The banner, or null"), 422: error("VALIDATION_FAILED") },
});
