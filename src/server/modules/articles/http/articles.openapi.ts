import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import {
  articleEditorViewSchema,
  articleLanguageSchema,
  articleListItemSchema,
  changeSlugRequestSchema,
  createArticleRequestSchema,
  envelope,
  listArticlesQuerySchema,
  lockRequestSchema,
  lockResponseSchema,
  revisionSummarySchema,
  saveVersionRequestSchema,
  saveWorkingCopyRequestSchema,
  saveWorkingCopyResponseSchema,
  slugCheckQuerySchema,
  slugCheckResponseSchema,
  updateArticleSettingsRequestSchema,
} from "@/shared/contracts/articles.contract";
import { checklistQuestionSchema, publishRequestSchema } from "@/shared/contracts/public-articles.contract";

const error = (description: string) => ({ description });
const json = <T extends z.ZodType>(schema: T, description: string) => ({ description, content: { "application/json": { schema } } });
const jsonBody = <T extends z.ZodType>(schema: T) => ({ content: { "application/json": { schema } } });
const idParams = z.object({ id: z.uuid() });
const translationParams = z.object({ id: z.uuid(), language: articleLanguageSchema });
const common = { 401: error("UNAUTHENTICATED"), 403: error("PERMISSION_DENIED or BAD_ORIGIN") };
const editorView = json(envelope(articleEditorViewSchema), "The article as the editor shows it");

openApiRegistry.registerPath({
  method: "get",
  path: "/api/articles",
  summary: "List articles for the dashboard (A-ART-10)",
  tags: ["articles"],
  request: { query: listArticlesQuerySchema },
  responses: {
    200: json(
      z.object({
        data: z.array(articleListItemSchema),
        meta: z.object({ page: z.number(), pageSize: z.number(), total: z.number(), waitingForReview: z.number() }),
      }),
      "Articles, newest change first",
    ),
    ...common,
    422: error("VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/articles",
  summary: "Create a draft article in one language",
  tags: ["articles"],
  request: { body: jsonBody(createArticleRequestSchema) },
  responses: { 201: editorView, ...common, 422: error("VALIDATION_FAILED or ARTICLE_SECTION_NOT_FOUND") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/articles/{id}",
  summary: "The editor view of an article",
  tags: ["articles"],
  request: { params: idParams },
  responses: { 200: editorView, ...common, 404: error("ARTICLE_NOT_FOUND") },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/articles/{id}",
  summary: "Change the fields both languages share (type, section, tags, featured image)",
  tags: ["articles"],
  request: { params: idParams, body: jsonBody(updateArticleSettingsRequestSchema) },
  responses: {
    200: editorView,
    ...common,
    404: error("ARTICLE_NOT_FOUND"),
    409: error("ARTICLE_ARCHIVED"),
    422: error("ARTICLE_SECTION_NOT_FOUND, ARTICLE_TAGS_NOT_FOUND or ARTICLE_MEDIA_NOT_USABLE"),
  },
});

openApiRegistry.registerPath({
  method: "put",
  path: "/api/articles/{id}/slug",
  summary: "Set the English slug shared by both languages",
  tags: ["articles"],
  request: { params: idParams, body: jsonBody(changeSlugRequestSchema) },
  responses: {
    200: editorView,
    ...common,
    409: error("ARTICLE_SLUG_TAKEN, ARTICLE_SLUG_RESERVED or ARTICLE_STATUS_CONFLICT"),
    422: error("ARTICLE_SLUG_INVALID or ARTICLE_SLUG_CHANGE_NOT_CONFIRMED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/articles/slug-check",
  summary: "Check a slug and suggest a free one",
  tags: ["articles"],
  request: { query: slugCheckQuerySchema },
  responses: { 200: json(envelope(slugCheckResponseSchema), "The normalised slug and its availability"), ...common, 422: error("ARTICLE_SLUG_INVALID") },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/articles/{id}/translations/{language}",
  summary: "Autosave the working copy of one language (readers never see it)",
  tags: ["articles"],
  request: { params: translationParams, body: jsonBody(saveWorkingCopyRequestSchema) },
  responses: {
    200: json(envelope(saveWorkingCopyResponseSchema), "Saved; with the server's requirement and readiness checks"),
    ...common,
    404: error("ARTICLE_NOT_FOUND or ARTICLE_TRANSLATION_NOT_FOUND"),
    409: error("ARTICLE_EDIT_CONFLICT or ARTICLE_ARCHIVED"),
    422: error("VALIDATION_FAILED, ARTICLE_VIDEO_URL_NOT_ALLOWED or ARTICLE_MEDIA_NOT_USABLE"),
    423: error("ARTICLE_OPENED_ELSEWHERE"),
  },
});

for (const method of ["post", "delete"] as const) {
  openApiRegistry.registerPath({
    method,
    path: "/api/articles/{id}/translations/{language}/lock",
    summary: method === "post" ? "Take or renew this tab's edit lock (2 minutes)" : "Release this tab's edit lock",
    tags: ["articles"],
    request: { params: translationParams, body: jsonBody(lockRequestSchema) },
    responses: {
      ...(method === "post" ? { 200: json(envelope(lockResponseSchema), "Lock held") } : { 204: error("Released") }),
      ...common,
      423: error("ARTICLE_OPENED_ELSEWHERE"),
    },
  });
}

openApiRegistry.registerPath({
  method: "post",
  path: "/api/articles/{id}/translations/{language}/versions",
  summary: "Save a version of the working copy (the Save button)",
  tags: ["articles"],
  request: { params: translationParams, body: jsonBody(saveVersionRequestSchema) },
  responses: { 201: json(envelope(revisionSummarySchema), "The saved version"), ...common, 409: error("ARTICLE_ARCHIVED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/articles/{id}/translations/{language}/publish",
  summary: "Publish one language now, with the pre-publish checklist",
  tags: ["articles"],
  request: { params: translationParams, body: jsonBody(publishRequestSchema) },
  responses: {
    200: editorView,
    ...common,
    404: error("ARTICLE_NOT_FOUND or ARTICLE_TRANSLATION_NOT_FOUND"),
    409: error("ARTICLE_STATUS_CONFLICT or ARTICLE_ARCHIVED"),
    422: error("ARTICLE_REQUIREMENTS_MISSING, ARTICLE_CHECKLIST_INCOMPLETE or ARTICLE_CHECKLIST_RISKY_NOT_CONFIRMED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/articles/checklist-questions",
  summary: "The pre-publish checklist questions",
  tags: ["articles"],
  responses: { 200: json(envelope(z.array(checklistQuestionSchema)), "Questions in order, with risky answers"), ...common },
});
