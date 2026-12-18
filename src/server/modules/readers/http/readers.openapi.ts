import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import { formTicketContract, formTicketQueryContract } from "@/shared/contracts/public-forms.contract";
import {
  bulkContactMessagesRequestContract,
  bulkResultContract,
  contactMessageContract,
  contactMessageListItemContract,
  deleteReaderDataRequestContract,
  deleteReaderDataResultContract,
  findReaderDataQueryContract,
  inboxCountsContract,
  listContactMessagesQueryContract,
  readerDataMatchContract,
  receivedContract,
  sendContactMessageRequestContract,
  updateContactMessageRequestContract,
} from "@/shared/contracts/readers.contract";

const error = (description: string) => ({ description });
const json = <T extends z.ZodType>(schema: T, description: string) => ({ description, content: { "application/json": { schema } } });
const body = <T extends z.ZodType>(schema: T) => ({ content: { "application/json": { schema } } });
const idParams = z.object({ id: z.uuid() });
const STAFF = { 401: error("UNAUTHENTICATED"), 403: error("PERMISSION_DENIED (messages) or BAD_ORIGIN") };
const OWNER = { 401: error("UNAUTHENTICATED"), 403: error("OWNER_ONLY or BAD_ORIGIN") };

openApiRegistry.registerPath({
  method: "get",
  path: "/api/public/forms/ticket",
  summary: "A signed ticket for a public form (no session); the form sends it back with the submission",
  tags: ["public"],
  request: { query: formTicketQueryContract },
  responses: { 200: json(formTicketContract, "Ticket, good for 2 hours"), 422: error("VALIDATION_FAILED"), 429: error("RATE_LIMITED, with Retry-After") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/public/contact-messages",
  summary: "Send a contact message (no session). Answers 202 the same way whether it was saved or dropped as spam",
  tags: ["public"],
  request: { body: body(sendContactMessageRequestContract) },
  responses: {
    202: json(receivedContract, "Received"),
    403: error("BAD_ORIGIN"),
    413: error("PAYLOAD_TOO_LARGE"),
    415: error("UNSUPPORTED_MEDIA_TYPE"),
    422: error("VALIDATION_FAILED or FORM_EXPIRED"),
    429: error("RATE_LIMITED, with Retry-After"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/inbox/counts",
  summary: "Unread counts of the inbox tabs the signed-in staff member may open",
  tags: ["inbox"],
  responses: { 200: json(inboxCountsContract, "Counts; tabs the actor can't open are left out"), 401: error("UNAUTHENTICATED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/contact-messages",
  summary: "Contact messages, newest first; filter by status, type, spam; search name, contact and message",
  tags: ["inbox"],
  request: { query: listContactMessagesQueryContract },
  responses: { 200: json(z.array(contactMessageListItemContract), "Messages; meta has page, pageSize, total and unread"), ...STAFF, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/contact-messages/{id}",
  summary: "One contact message with its reply links",
  tags: ["inbox"],
  request: { params: idParams },
  responses: { 200: json(contactMessageContract, "The message"), ...STAFF, 404: error("CONTACT_MESSAGE_NOT_FOUND") },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/contact-messages/{id}",
  summary: "Mark read or unread, replied, archived or restored",
  tags: ["inbox"],
  request: { params: idParams, body: body(updateContactMessageRequestContract) },
  responses: { 200: json(contactMessageContract, "Updated"), ...STAFF, 404: error("CONTACT_MESSAGE_NOT_FOUND"), 409: error("INBOX_TRANSITION_NOT_ALLOWED"), 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/contact-messages/{id}",
  summary: "Delete a contact message",
  tags: ["inbox"],
  request: { params: idParams },
  responses: { 204: error("Deleted"), ...STAFF, 404: error("CONTACT_MESSAGE_NOT_FOUND") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/contact-messages/bulk",
  summary: "Mark several messages read, or archive them; the ones that can't move are skipped",
  tags: ["inbox"],
  request: { body: body(bulkContactMessagesRequestContract) },
  responses: { 200: json(bulkResultContract, "How many moved and how many were skipped"), ...STAFF, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/reader-data",
  summary: "Find a reader's data by email, phone or name (owner only)",
  tags: ["reader-data"],
  request: { query: findReaderDataQueryContract },
  responses: { 200: json(z.array(readerDataMatchContract), "Matches of every kind"), ...OWNER, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/reader-data/delete",
  summary: "Delete the chosen reader data for good and mark the request done (owner only)",
  tags: ["reader-data"],
  request: { body: body(deleteReaderDataRequestContract) },
  responses: { 200: json(deleteReaderDataResultContract, "Counts per kind"), ...OWNER, 422: error("VALIDATION_FAILED") },
});
