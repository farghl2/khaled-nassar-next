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
import {
  checklistQuestionSchema,
  correctionSchema,
  publishChangesRequestSchema,
  publishRequestSchema,
  revisionSchema,
  rewordCorrectionRequestSchema,
  unpublishRequestSchema,
} from "@/shared/contracts/public-articles.contract";
import { rejectRequestSchema, replaceChecklistRequestSchema, scheduleRequestSchema } from "./article-review.routes";
import { cardLineRequestSchema, quickPublishRequestSchema } from "./article-distribution.routes";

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

const revisionParams = translationParams.extend({ revisionId: z.uuid() });
const correctionParams = translationParams.extend({ correctionId: z.uuid() });
const liveErrors = {
  ...common,
  404: error("ARTICLE_NOT_FOUND or ARTICLE_TRANSLATION_NOT_FOUND"),
  409: error("ARTICLE_STATUS_CONFLICT or ARTICLE_ARCHIVED"),
};

openApiRegistry.registerPath({
  method: "post",
  path: "/api/articles/{id}/translations/{language}/publish-changes",
  summary: "Publish the working copy of a live article as a minor fix, an update or a correction",
  tags: ["articles"],
  request: { params: translationParams, body: jsonBody(publishChangesRequestSchema) },
  responses: { 200: editorView, ...liveErrors, 422: error("ARTICLE_CORRECTION_DESCRIPTION_REQUIRED, ARTICLE_REQUIREMENTS_MISSING or a checklist error") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/articles/{id}/translations/{language}/republish",
  summary: "Publish an unpublished language again, with the checklist",
  tags: ["articles"],
  request: { params: translationParams, body: jsonBody(publishRequestSchema) },
  responses: { 200: editorView, ...liveErrors, 422: error("ARTICLE_REQUIREMENTS_MISSING or a checklist error") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/articles/{id}/translations/{language}/unpublish",
  summary: "Take one language (or both) off the site; its URL answers 410",
  tags: ["articles"],
  request: { params: translationParams, body: jsonBody(unpublishRequestSchema) },
  responses: { 200: editorView, ...liveErrors },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/articles/{id}/translations/{language}/mark-up-to-date",
  summary: "Clear the 'original updated since translation' flag",
  tags: ["articles"],
  request: { params: translationParams },
  responses: { 200: editorView, ...liveErrors },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/articles/{id}/translations/{language}/versions",
  summary: "Versions of one language, newest first",
  tags: ["articles"],
  request: { params: translationParams },
  responses: { 200: json(envelope(z.array(revisionSchema)), "Versions with their snapshots"), ...liveErrors },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/articles/{id}/translations/{language}/versions/{revisionId}",
  summary: "One version with its snapshot and checklist answers",
  tags: ["articles"],
  request: { params: revisionParams },
  responses: { 200: json(envelope(revisionSchema), "The version"), ...liveErrors },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/articles/{id}/translations/{language}/versions/{revisionId}/restore",
  summary: "Bring a version back into the working copy (the current copy is saved first)",
  tags: ["articles"],
  request: { params: revisionParams },
  responses: { 200: editorView, ...liveErrors },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/articles/{id}/translations/{language}/corrections/{correctionId}",
  summary: "Reword a correction (corrections are never deleted)",
  tags: ["articles"],
  request: { params: correctionParams, body: jsonBody(rewordCorrectionRequestSchema) },
  responses: { 200: json(envelope(correctionSchema), "The reworded correction"), ...liveErrors, 422: error("ARTICLE_CORRECTION_DESCRIPTION_REQUIRED") },
});

for (const [path, summary, status] of [
  ["/api/articles/{id}/duplicate", "Duplicate as a new draft (no slug, no versions)", 201],
  ["/api/articles/{id}/archive", "Archive: every language goes offline", 200],
  ["/api/articles/{id}/restore", "Restore an archived article", 200],
] as const) {
  openApiRegistry.registerPath({ method: "post", path, summary, tags: ["articles"], request: { params: idParams }, responses: { [status]: editorView, ...liveErrors } });
}

openApiRegistry.registerPath({
  method: "post",
  path: "/api/articles/{id}/translations",
  summary: "Add the other language as a linked draft (same section, type, tags, image and slug)",
  tags: ["articles"],
  request: { params: idParams, body: jsonBody(z.object({ language: articleLanguageSchema })) },
  responses: { 201: editorView, ...liveErrors, 409: error("ARTICLE_TRANSLATION_EXISTS or ARTICLE_ARCHIVED") },
});

for (const [action, summary, body] of [
  ["submit", "Submit for review (people without publish)", null],
  ["withdraw", "Take a submission back to draft", null],
  ["reject", "Reject a submission with a reason", rejectRequestSchema],
  ["schedule", "Schedule publishing (checklist answered now, text frozen)", scheduleRequestSchema],
  ["cancel-schedule", "Cancel a scheduled publish", null],
] as const) {
  openApiRegistry.registerPath({
    method: "post",
    path: `/api/articles/{id}/translations/{language}/${action}`,
    summary,
    tags: ["articles"],
    request: { params: translationParams, ...(body ? { body: jsonBody(body) } : {}) },
    responses: { 200: editorView, ...liveErrors, 422: error("VALIDATION_FAILED, ARTICLE_REASON_REQUIRED, ARTICLE_SCHEDULE_TIME_INVALID, requirements or checklist errors") },
  });
}

const previewLinkSchema = z.object({ id: z.uuid(), expiresAt: z.iso.datetime(), createdAt: z.iso.datetime() });
openApiRegistry.registerPath({
  method: "post",
  path: "/api/articles/{id}/translations/{language}/preview-links",
  summary: "Create a 24-hour secret preview link (the URL is shown once)",
  tags: ["articles"],
  request: { params: translationParams },
  responses: { 201: json(envelope(z.object({ id: z.uuid(), url: z.string(), expiresAt: z.iso.datetime() })), "The link"), ...liveErrors },
});
openApiRegistry.registerPath({
  method: "get",
  path: "/api/articles/{id}/translations/{language}/preview-links",
  summary: "Active preview links",
  tags: ["articles"],
  request: { params: translationParams },
  responses: { 200: json(envelope(z.array(previewLinkSchema)), "Links without their tokens"), ...liveErrors },
});
openApiRegistry.registerPath({
  method: "delete",
  path: "/api/articles/{id}/translations/{language}/preview-links/{linkId}",
  summary: "Stop a preview link",
  tags: ["articles"],
  request: { params: translationParams.extend({ linkId: z.uuid() }) },
  responses: { 204: error("Revoked"), ...liveErrors },
});
openApiRegistry.registerPath({
  method: "put",
  path: "/api/articles/checklist-questions",
  summary: "Replace the pre-publish checklist (owner only); questions left out become inactive",
  tags: ["articles"],
  request: { body: jsonBody(replaceChecklistRequestSchema) },
  responses: { 200: json(envelope(z.array(checklistQuestionSchema)), "The questions"), ...common, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/articles/quick",
  summary: "Publish breaking news from a phone; the phone's clientId makes retries safe (201 new, 200 already sent)",
  tags: ["articles"],
  request: { body: jsonBody(quickPublishRequestSchema) },
  responses: { 201: editorView, 200: editorView, ...common, 409: error("ARTICLE_SLUG_TAKEN or ARTICLE_SLUG_RESERVED"), 422: error("VALIDATION_FAILED, ARTICLE_SECTION_NOT_FOUND, ARTICLE_MEDIA_NOT_USABLE or a checklist error") },
});
openApiRegistry.registerPath({
  method: "get",
  path: "/api/articles/{id}/translations/{language}/share-text",
  summary: "WhatsApp channel text with the UTM link, and the share card URLs",
  tags: ["articles"],
  request: { params: translationParams },
  responses: { 200: json(envelope(z.object({ text: z.string(), link: z.string(), articleUrl: z.string(), cards: z.object({ landscape: z.string(), portrait: z.string() }) })), "Ready to copy"), ...liveErrors },
});
openApiRegistry.registerPath({
  method: "put",
  path: "/api/articles/{id}/translations/{language}/card-line",
  summary: "The line on the share card (empty = first point, else headline)",
  tags: ["articles"],
  request: { params: translationParams, body: jsonBody(cardLineRequestSchema) },
  responses: { 200: json(envelope(z.object({ cardLine: z.string().nullable() })), "Saved"), ...liveErrors },
});
openApiRegistry.registerPath({
  method: "get",
  path: "/api/articles/section-options",
  summary: "Live sections for article forms",
  tags: ["articles"],
  responses: { 200: json(envelope(z.array(z.object({ id: z.uuid(), nameAr: z.string(), nameEn: z.string() }))), "Sections in menu order"), ...common },
});
