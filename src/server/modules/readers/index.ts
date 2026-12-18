// Public surface of the readers module (spec 09, phase 1): the contact form, the inbox and reader data.
// Importing it also registers its routes in the OpenAPI document.
import "./http/readers.openapi";

export { ContactMessagesCounter, BulkUpdateContactMessages, DeleteContactMessage, GetContactMessage, ListContactMessages, UpdateContactMessage } from "./application/contact-messages.use-cases";
export { GetInboxCounts, type InboxCounter, type InboxKind } from "./application/inbox-counts";
export { ContactMessagesReaderData, DeleteReaderData, FindReaderData } from "./application/reader-data.use-cases";
export type { ReaderDataProvider } from "./application/ports/reader-data-provider";
export type { StaffAlerts } from "./application/ports/staff-alerts";
export { PurgeExpiredReaderData } from "./application/purge-expired-reader-data.use-case";
export { SendContactMessage } from "./application/send-contact-message.use-case";
// The shared inbox vocabulary (spec 09 §3.5), for spec 10's proofreading requests.
export { assertInboxMove, canMoveInbox, INBOX_STATUSES, type InboxStatus } from "./domain/inbox-status";
export { RETENTION } from "./domain/retention";
export { createFormTicketHandler, createSendContactMessageHandler } from "./http/public-readers.routes";
export {
  createBulkContactMessagesHandler,
  createDeleteContactMessageHandler,
  createDeleteReaderDataHandler,
  createFindReaderDataHandler,
  createGetContactMessageHandler,
  createInboxCountsHandler,
  createListContactMessagesHandler,
  createUpdateContactMessageHandler,
} from "./http/staff-readers.routes";
