import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import {
  addKeyQuestionRequestContract,
  addTimelineEventRequestContract,
  changeStoryFileSlugRequestContract,
  createStoryFileRequestContract,
  keyQuestionResponseContract,
  keyQuestionsResponseContract,
  listStoryFilesQueryContract,
  moveTimelineEventRequestContract,
  reorderKeyQuestionsRequestContract,
  storyFileEditorResponseContract,
  storyFileListResponseContract,
  storyFileOptionsResponseContract,
  storyFileSlugCheckQueryContract,
  storyFileSlugCheckResponseContract,
  timelineEntryResponseContract,
  timelineResponseContract,
  updateKeyQuestionRequestContract,
  updateStoryFileRequestContract,
  updateTimelineEventRequestContract,
} from "@/shared/contracts/story-files.contract";

const error = (description: string) => ({ description });
const json = <T extends z.ZodType>(schema: T, description: string) => ({ description, content: { "application/json": { schema } } });
const body = <T extends z.ZodType>(schema: T) => ({ body: { content: { "application/json": { schema } } } });
const fileParams = z.object({ id: z.uuid() });
const eventParams = z.object({ id: z.uuid(), eventId: z.uuid() });
const questionParams = z.object({ id: z.uuid(), questionId: z.uuid() });
const AUTH = { 401: error("UNAUTHENTICATED"), 403: error("PERMISSION_DENIED or BAD_ORIGIN") };
const tags = ["story-files"];
const FILE = "/api/story-files/{id}";

openApiRegistry.registerPath({
  method: "get",
  path: "/api/story-files",
  summary: "Story files for the dashboard: active, draft, closed (files)",
  tags,
  request: { query: listStoryFilesQueryContract },
  responses: { 200: json(storyFileListResponseContract, "Files"), ...AUTH, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/story-files",
  summary: "New story file, saved as a draft (files)",
  tags,
  request: body(createStoryFileRequestContract),
  responses: {
    201: json(storyFileEditorResponseContract, "Draft created; meta.warnings may hold MANY_ACTIVE_FILES"),
    ...AUTH,
    409: error("STORY_FILE_SLUG_TAKEN (meta.suggestion) or STORY_FILE_SLUG_RESERVED"),
    422: error("VALIDATION_FAILED, STORY_FILE_SLUG_INVALID or MEDIA_NOT_READY"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/story-files/options",
  summary: "Drafts and active files for the editor's picker; closed ones only by id (files or draft)",
  tags,
  request: { query: z.object({ q: z.string().optional(), ids: z.string().optional().describe("Comma-separated ids") }) },
  responses: { 200: json(storyFileOptionsResponseContract, "Options"), ...AUTH, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/story-files/slug-check",
  summary: "Is this slug free? With a suggestion when not (files)",
  tags,
  request: { query: storyFileSlugCheckQueryContract },
  responses: { 200: json(storyFileSlugCheckResponseContract, "Check"), ...AUTH, 422: error("STORY_FILE_SLUG_INVALID") },
});

openApiRegistry.registerPath({
  method: "get",
  path: FILE,
  summary: "A file with its timeline, key questions, articles and readiness (files)",
  tags,
  request: { params: fileParams },
  responses: { 200: json(storyFileEditorResponseContract, "File"), ...AUTH, 404: error("STORY_FILE_NOT_FOUND") },
});

openApiRegistry.registerPath({
  method: "patch",
  path: FILE,
  summary: "Edit a file's text and image (files)",
  tags,
  request: { params: fileParams, ...body(updateStoryFileRequestContract) },
  responses: { 200: json(storyFileEditorResponseContract, "Updated"), ...AUTH, 404: error("STORY_FILE_NOT_FOUND"), 422: error("VALIDATION_FAILED or MEDIA_NOT_READY") },
});

openApiRegistry.registerPath({
  method: "delete",
  path: FILE,
  summary: "Delete a draft that was never public (files and delete)",
  tags,
  request: { params: fileParams },
  responses: { 204: error("Deleted"), ...AUTH, 404: error("STORY_FILE_NOT_FOUND"), 409: error("STORY_FILE_NOT_DELETABLE") },
});

openApiRegistry.registerPath({
  method: "put",
  path: `${FILE}/slug`,
  summary: "Change the slug; a public file needs confirmRedirect and its old URLs redirect (files)",
  tags,
  request: { params: fileParams, ...body(changeStoryFileSlugRequestContract) },
  responses: {
    200: json(storyFileEditorResponseContract, "Changed"),
    ...AUTH,
    409: error("STORY_FILE_SLUG_TAKEN or STORY_FILE_SLUG_RESERVED"),
    422: error("STORY_FILE_SLUG_INVALID or STORY_FILE_SLUG_CHANGE_NOT_CONFIRMED"),
  },
});

for (const [action, summary] of [
  ["make-public", "Make a draft public: needs a slug, an image and one complete language (files)"],
  ["close", "Close an active file; its page stays with a notice (files)"],
  ["reopen", "Reopen a closed file (files)"],
  ["refresh", "Try the public refresh again after it failed (files)"],
] as const) {
  openApiRegistry.registerPath({
    method: "post",
    path: `${FILE}/${action}`,
    summary,
    tags,
    request: { params: fileParams },
    responses: {
      200: json(storyFileEditorResponseContract, "Done; meta.warnings may hold MANY_ACTIVE_FILES"),
      ...AUTH,
      404: error("STORY_FILE_NOT_FOUND"),
      409: error("STORY_FILE_STATUS_CONFLICT"),
      422: error("STORY_FILE_NOT_READY (meta.missing)"),
    },
  });
}

openApiRegistry.registerPath({
  method: "post",
  path: `${FILE}/timeline`,
  summary: "Add a manual timeline event at the end of its day (files)",
  tags,
  request: { params: fileParams, ...body(addTimelineEventRequestContract) },
  responses: { 201: json(timelineEntryResponseContract, "Added"), ...AUTH, 404: error("STORY_FILE_NOT_FOUND"), 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "patch",
  path: `${FILE}/timeline/{eventId}`,
  summary: "Edit an event; linked events take only custom lines, isKey and isHidden (files)",
  tags,
  request: { params: eventParams, ...body(updateTimelineEventRequestContract) },
  responses: { 200: json(timelineEntryResponseContract, "Updated"), ...AUTH, 404: error("TIMELINE_EVENT_NOT_FOUND"), 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "delete",
  path: `${FILE}/timeline/{eventId}`,
  summary: "Delete a manual event (files)",
  tags,
  request: { params: eventParams },
  responses: { 204: error("Deleted"), ...AUTH, 404: error("TIMELINE_EVENT_NOT_FOUND"), 409: error("TIMELINE_EVENT_IS_LINKED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: `${FILE}/timeline/{eventId}/move`,
  summary: "Move an event up or down within its day; returns the whole timeline (files)",
  tags,
  request: { params: eventParams, ...body(moveTimelineEventRequestContract) },
  responses: { 200: json(timelineResponseContract, "Timeline"), ...AUTH, 404: error("TIMELINE_EVENT_NOT_FOUND"), 409: error("TIMELINE_MOVE_NOT_ALLOWED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: `${FILE}/questions`,
  summary: "Add a key question with its supporting article; at most 8 (files)",
  tags,
  request: { params: fileParams, ...body(addKeyQuestionRequestContract) },
  responses: {
    201: json(keyQuestionResponseContract, "Added"),
    ...AUTH,
    404: error("STORY_FILE_NOT_FOUND"),
    422: error("KEY_QUESTION_LIMIT, SUPPORTING_ARTICLE_NOT_USABLE or VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "patch",
  path: `${FILE}/questions/{questionId}`,
  summary: "Edit a key question (files)",
  tags,
  request: { params: questionParams, ...body(updateKeyQuestionRequestContract) },
  responses: {
    200: json(keyQuestionResponseContract, "Updated"),
    ...AUTH,
    404: error("KEY_QUESTION_NOT_FOUND"),
    422: error("SUPPORTING_ARTICLE_NOT_USABLE or VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "delete",
  path: `${FILE}/questions/{questionId}`,
  summary: "Delete a key question (files)",
  tags,
  request: { params: questionParams },
  responses: { 204: error("Deleted"), ...AUTH, 404: error("KEY_QUESTION_NOT_FOUND") },
});

openApiRegistry.registerPath({
  method: "put",
  path: `${FILE}/questions/order`,
  summary: "Reorder the key questions; takes the full list of ids (files)",
  tags,
  request: { params: fileParams, ...body(reorderKeyQuestionsRequestContract) },
  responses: { 200: json(keyQuestionsResponseContract, "Questions in order"), ...AUTH, 422: error("ORDER_MISMATCH") },
});
