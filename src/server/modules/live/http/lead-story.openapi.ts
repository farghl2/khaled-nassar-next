import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import {
  leadStoryArticleOptionsQueryContract,
  leadStoryArticleOptionsResponseContract,
  leadStoryLanguageParamsContract,
  leadStoryPinResponseContract,
  leadStoryPinsResponseContract,
  pinLeadStoryRequestContract,
} from "@/shared/contracts/lead-story.contract";

const error = (description: string) => ({ description });
const json = <T extends z.ZodType>(schema: T, description: string) => ({ description, content: { "application/json": { schema } } });
const AUTH = { 401: error("UNAUTHENTICATED"), 403: error("PERMISSION_DENIED or BAD_ORIGIN") };
const tags = ["lead-story"];
const PIN = "/api/settings/lead-stories/{language}";

openApiRegistry.registerPath({
  method: "get",
  path: "/api/settings/lead-stories",
  summary: "The lead story pinned per language, with its article and whether it is in effect now (siteNav)",
  tags,
  responses: { 200: json(leadStoryPinsResponseContract, "One entry per pinned language, ended pins included; empty when nothing is pinned"), ...AUTH },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/settings/lead-stories/article-options",
  summary: "Published articles in the language to pin, newest first; with articleId, only that article (siteNav)",
  tags,
  request: { query: leadStoryArticleOptionsQueryContract },
  responses: { 200: json(leadStoryArticleOptionsResponseContract, "Articles"), ...AUTH, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "put",
  path: PIN,
  summary: "Pin an article on top of the home page in that language, for 1 hour to 7 days or until removed (siteNav)",
  tags,
  request: { params: leadStoryLanguageParamsContract, body: { content: { "application/json": { schema: pinLeadStoryRequestContract } } } },
  responses: {
    200: json(leadStoryPinResponseContract, "The pin"),
    ...AUTH,
    422: error("LEAD_STORY_TARGET_INVALID, LEAD_STORY_DURATION_INVALID or VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "delete",
  path: PIN,
  summary: "Remove the pin: the home page shows the newest article again (siteNav)",
  tags,
  request: { params: leadStoryLanguageParamsContract },
  responses: { 204: error("Removed, or nothing was pinned"), ...AUTH, 422: error("VALIDATION_FAILED") },
});
