import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import {
  bulkProofreadingRequestsContract,
  listProofreadingRequestsQueryContract,
  proofreadingRequestContract,
  proofreadingRequestListItemContract,
  sampleLinkContract,
  sampleUploadContract,
  startSampleUploadRequestContract,
  submitProofreadingRequestContract,
  updateProofreadingRequestContract,
} from "@/shared/contracts/proofreading-requests.contract";
import { bulkResultContract, receivedContract } from "@/shared/contracts/readers.contract";
import {
  createReviewRequestContract,
  deleteWorkResultContract,
  orderRequestContract,
  reviewContract,
  reviewDisplayRequestContract,
  updateReviewRequestContract,
  updateWorkRequestContract,
  workContract,
  workFieldsContract,
} from "@/shared/contracts/works.contract";

const error = (description: string) => ({ description });
const json = <T extends z.ZodType>(schema: T, description: string) => ({ description, content: { "application/json": { schema } } });
const body = <T extends z.ZodType>(schema: T) => ({ content: { "application/json": { schema } } });
const idParams = z.object({ id: z.uuid() });
const staff = (permission: string) => ({ 401: error("UNAUTHENTICATED"), 403: error(`PERMISSION_DENIED (${permission}) or BAD_ORIGIN`) });
const PUBLIC_WRITE = { 403: error("BAD_ORIGIN"), 413: error("PAYLOAD_TOO_LARGE"), 415: error("UNSUPPORTED_MEDIA_TYPE"), 429: error("RATE_LIMITED, with Retry-After") };

const register = (route: Parameters<typeof openApiRegistry.registerPath>[0]) => openApiRegistry.registerPath(route);

// Works (A-WORK-01)
register({ method: "get", path: "/api/works", summary: "Every work in its manual order, with covers and review counts", tags: ["works"], responses: { 200: json(z.array(workContract), "Works"), ...staff("worksEdit") } });
register({ method: "post", path: "/api/works", summary: "Add a work on top of the list", tags: ["works"], request: { body: body(workFieldsContract) }, responses: { 201: json(workContract, "Created"), ...staff("worksEdit"), 422: error("VALIDATION_FAILED or MEDIA_*") } });
register({ method: "get", path: "/api/works/{id}", summary: "One work", tags: ["works"], request: { params: idParams }, responses: { 200: json(workContract, "The work"), ...staff("worksEdit"), 404: error("WORK_NOT_FOUND") } });
register({ method: "patch", path: "/api/works/{id}", summary: "Save the form, or flip the list's switches", tags: ["works"], request: { params: idParams, body: body(updateWorkRequestContract) }, responses: { 200: json(workContract, "Updated"), ...staff("worksEdit"), 404: error("WORK_NOT_FOUND"), 422: error("VALIDATION_FAILED") } });
register({ method: "delete", path: "/api/works/{id}", summary: "Delete a work; its reviews stay without the book link", tags: ["works"], request: { params: idParams }, responses: { 200: json(deleteWorkResultContract, "Deleted"), ...staff("worksEdit"), 404: error("WORK_NOT_FOUND") } });
register({ method: "put", path: "/api/works/order", summary: "Save the manual order (every work, once)", tags: ["works"], request: { body: body(orderRequestContract) }, responses: { 204: error("Saved"), ...staff("worksEdit"), 409: error("ORDER_MISMATCH") } });

// Reviews (A-WORK-02)
register({ method: "get", path: "/api/reviews", summary: "Every review, the pinned one first", tags: ["reviews"], responses: { 200: json(z.array(reviewContract), "Reviews"), ...staff("reviewsEdit or reviewsShow") } });
register({ method: "post", path: "/api/reviews", summary: "Add a review (hidden unless reviewsShow asks to show it)", tags: ["reviews"], request: { body: body(createReviewRequestContract) }, responses: { 201: json(reviewContract, "Created"), ...staff("reviewsEdit"), 422: error("VALIDATION_FAILED, REVIEW_NEEDS_PERMISSION or REVIEW_WORK_NOT_FOUND") } });
register({ method: "get", path: "/api/reviews/{id}", summary: "One review", tags: ["reviews"], request: { params: idParams }, responses: { 200: json(reviewContract, "The review"), ...staff("reviewsEdit or reviewsShow"), 404: error("REVIEW_NOT_FOUND") } });
register({ method: "patch", path: "/api/reviews/{id}", summary: "Save the form; changed words of a visible review hide it unless the actor has reviewsShow", tags: ["reviews"], request: { params: idParams, body: body(updateReviewRequestContract) }, responses: { 200: json(reviewContract, "Updated"), ...staff("reviewsEdit"), 404: error("REVIEW_NOT_FOUND"), 422: error("VALIDATION_FAILED") } });
register({ method: "patch", path: "/api/reviews/{id}/display", summary: "Show, hide, pin or unpin a review", tags: ["reviews"], request: { params: idParams, body: body(reviewDisplayRequestContract) }, responses: { 200: json(reviewContract, "Updated"), ...staff("reviewsShow"), 404: error("REVIEW_NOT_FOUND"), 422: error("REVIEW_NEEDS_PERMISSION") } });
register({ method: "delete", path: "/api/reviews/{id}", summary: "Delete a review (a visible one also needs reviewsShow)", tags: ["reviews"], request: { params: idParams }, responses: { 204: error("Deleted"), ...staff("reviewsEdit"), 404: error("REVIEW_NOT_FOUND") } });
register({ method: "put", path: "/api/reviews/order", summary: "Save the manual order (every review, once)", tags: ["reviews"], request: { body: body(orderRequestContract) }, responses: { 204: error("Saved"), ...staff("reviewsShow"), 409: error("ORDER_MISMATCH") } });

// Proofreading requests (R-WORK-03, A-INBOX-01)
register({
  method: "post",
  path: "/api/public/proofreading-requests/sample-uploads",
  summary: "A presigned upload for the request's sample (PDF or Word, up to 10 MB; no session)",
  tags: ["public"],
  request: { body: body(startSampleUploadRequestContract) },
  responses: { 201: json(sampleUploadContract, "Upload URL and the one-time token the form sends back"), ...PUBLIC_WRITE, 422: error("VALIDATION_FAILED, MEDIA_TYPE_NOT_ALLOWED, MEDIA_TOO_LARGE or FORM_EXPIRED") },
});
register({
  method: "post",
  path: "/api/public/proofreading-requests",
  summary: "Send a proofreading request (no session). Answers 202 the same way whether it was saved or dropped as spam",
  tags: ["public"],
  request: { body: body(submitProofreadingRequestContract) },
  responses: { 202: json(receivedContract, "Received"), ...PUBLIC_WRITE, 422: error("VALIDATION_FAILED, SAMPLE_UPLOAD_INVALID or FORM_EXPIRED") },
});
register({ method: "get", path: "/api/proofreading-requests", summary: "Proofreading requests, newest first; filter by status and spam; search name, contact and book title", tags: ["inbox"], request: { query: listProofreadingRequestsQueryContract }, responses: { 200: json(z.array(proofreadingRequestListItemContract), "Requests; meta has page, pageSize, total and unread"), ...staff("requests"), 422: error("VALIDATION_FAILED") } });
register({ method: "get", path: "/api/proofreading-requests/{id}", summary: "One request with reply links and its sample's name and size", tags: ["inbox"], request: { params: idParams }, responses: { 200: json(proofreadingRequestContract, "The request"), ...staff("requests"), 404: error("PROOFREADING_REQUEST_NOT_FOUND") } });
register({ method: "patch", path: "/api/proofreading-requests/{id}", summary: "Mark read or unread, replied, archived or restored", tags: ["inbox"], request: { params: idParams, body: body(updateProofreadingRequestContract) }, responses: { 200: json(proofreadingRequestContract, "Updated"), ...staff("requests"), 404: error("PROOFREADING_REQUEST_NOT_FOUND"), 409: error("INBOX_TRANSITION_NOT_ALLOWED") } });
register({ method: "delete", path: "/api/proofreading-requests/{id}", summary: "Delete a request and its sample", tags: ["inbox"], request: { params: idParams }, responses: { 204: error("Deleted"), ...staff("requests"), 404: error("PROOFREADING_REQUEST_NOT_FOUND") } });
register({ method: "post", path: "/api/proofreading-requests/bulk", summary: "Mark several requests read, or archive them", tags: ["inbox"], request: { body: body(bulkProofreadingRequestsContract) }, responses: { 200: json(bulkResultContract, "How many moved and how many were skipped"), ...staff("requests"), 422: error("VALIDATION_FAILED") } });
register({ method: "post", path: "/api/proofreading-requests/{id}/sample-link", summary: "A 5-minute download of the sample (logged)", tags: ["inbox"], request: { params: idParams }, responses: { 200: json(sampleLinkContract, "Link"), ...staff("requests"), 404: error("PROOFREADING_REQUEST_NOT_FOUND"), 409: error("SAMPLE_DELETED") } });
