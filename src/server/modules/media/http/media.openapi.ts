import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import {
  completeUploadRequestSchema,
  getMediaResponseSchema,
  listMediaQuerySchema,
  listMediaResponseSchema,
  mediaEnvelopeResponseSchema,
  privateLinkResponseSchema,
  startUploadRequestSchema,
  startUploadResponseSchema,
  updateMediaDetailsRequestSchema,
} from "@/shared/contracts/media.contract";

const error = (description: string) => ({ description });

openApiRegistry.registerPath({
  method: "post",
  path: "/api/media/uploads",
  summary: "Start a direct-to-R2 media upload and return a presigned PUT URL",
  tags: ["media"],
  request: {
    body: { content: { "application/json": { schema: startUploadRequestSchema } } },
  },
  responses: {
    201: {
      description: "Upload session created; client PUTs the file to uploadUrl with the required headers",
      content: { "application/json": { schema: startUploadResponseSchema } },
    },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or BAD_ORIGIN"),
    422: error("VALIDATION_FAILED, MEDIA_TYPE_NOT_ALLOWED, or MEDIA_TOO_LARGE"),
    503: error("SERVICE_UNAVAILABLE"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/media/uploads/{uploadId}/complete",
  summary: "Complete a direct-to-R2 upload, create the media row, and enqueue processing",
  tags: ["media"],
  request: {
    params: z.object({ uploadId: z.uuid() }),
    body: { content: { "application/json": { schema: completeUploadRequestSchema } } },
  },
  responses: {
    201: {
      description: "Media row created with status processing",
      content: { "application/json": { schema: mediaEnvelopeResponseSchema } },
    },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED, UPLOAD_OWNER_ONLY, or BAD_ORIGIN"),
    404: error("MEDIA_UPLOAD_NOT_FOUND"),
    409: error("MEDIA_UPLOAD_EXPIRED"),
    422: error("VALIDATION_FAILED, MEDIA_FILE_MISMATCH, or MEDIA_CREDIT_REQUIRED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/media",
  summary: "List media library items with optional kind, status, and search filters",
  tags: ["media"],
  request: {
    query: listMediaQuerySchema,
  },
  responses: {
    200: {
      description: "Paginated media library items",
      content: { "application/json": { schema: listMediaResponseSchema } },
    },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED"),
    422: error("VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/media/{id}",
  summary: "Get media item details and where it is used",
  tags: ["media"],
  request: {
    params: z.object({ id: z.uuid() }),
  },
  responses: {
    200: {
      description: "Media item with usages",
      content: { "application/json": { schema: getMediaResponseSchema } },
    },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED"),
    404: error("MEDIA_NOT_FOUND"),
    422: error("VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/media/{id}",
  summary: "Update editable metadata fields on a media item",
  tags: ["media"],
  request: {
    params: z.object({ id: z.uuid() }),
    body: { content: { "application/json": { schema: updateMediaDetailsRequestSchema } } },
  },
  responses: {
    200: {
      description: "Updated media item",
      content: { "application/json": { schema: mediaEnvelopeResponseSchema } },
    },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or BAD_ORIGIN"),
    404: error("MEDIA_NOT_FOUND"),
    422: error("VALIDATION_FAILED or MEDIA_CREDIT_REQUIRED"),
  },
});

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/media/{id}",
  summary: "Delete an unused media item",
  tags: ["media"],
  request: {
    params: z.object({ id: z.uuid() }),
  },
  responses: {
    204: { description: "Media item deleted" },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or BAD_ORIGIN"),
    404: error("MEDIA_NOT_FOUND"),
    409: error("MEDIA_IN_USE (includes meta.usages)"),
    422: error("VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/media/{id}/private-link",
  summary: "Create a 5-minute presigned GET URL for a private media file",
  tags: ["media"],
  request: {
    params: z.object({ id: z.uuid() }),
  },
  responses: {
    200: {
      description: "Presigned private download URL",
      content: { "application/json": { schema: privateLinkResponseSchema } },
    },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED"),
    404: error("MEDIA_NOT_FOUND"),
    409: error("MEDIA_NOT_PRIVATE"),
    422: error("VALIDATION_FAILED"),
  },
});
