import { z } from "zod";

/**
 * Readers API (spec 09 §5): the public contact form, the staff inbox and "Find and delete reader data".
 * Field limits match ContactMessage (§3.1). The browser imports only the types.
 */

export const CONTACT_MESSAGE_TYPES = ["general", "tip", "data_deletion"] as const;
export const INBOX_STATUSES = ["unread", "read", "archived"] as const;

export const sendContactMessageRequestContract = z
  .object({
    type: z.enum(CONTACT_MESSAGE_TYPES),
    name: z.string().trim().min(1).max(100),
    contact: z.string().trim().min(3).max(200),
    message: z.string().trim().min(10).max(5000),
    language: z.enum(["ar", "en"]),
    ticket: z.string().max(512).default(""),
    /** The hidden honeypot field: always empty for people. */
    website: z.string().max(500).default(""),
  })
  .meta({ id: "SendContactMessageRequest" });

export const receivedContract = z.object({ received: z.literal(true) }).meta({ id: "Received" });

const replyLinksContract = z.object({ email: z.string().optional(), whatsapp: z.string().optional(), call: z.string().optional() });

const contactMessageBase = {
  id: z.uuid(),
  type: z.enum(CONTACT_MESSAGE_TYPES),
  name: z.string(),
  contact: z.string(),
  contactKind: z.enum(["email", "phone", "other"]),
  language: z.enum(["ar", "en"]),
  status: z.enum(INBOX_STATUSES),
  suspectedSpam: z.boolean(),
  repliedAt: z.iso.datetime().nullable(),
  statusChangedAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
};

export const contactMessageContract = z.object({ ...contactMessageBase, message: z.string(), replyLinks: replyLinksContract }).meta({ id: "ContactMessage" });

export const contactMessageListItemContract = z.object({ ...contactMessageBase, preview: z.string() }).meta({ id: "ContactMessageListItem" });

export const listContactMessagesQueryContract = z.object({
  status: z.enum(INBOX_STATUSES).optional(),
  type: z.enum(CONTACT_MESSAGE_TYPES).optional(),
  spam: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  q: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const updateContactMessageRequestContract = z
  .object({ status: z.enum(INBOX_STATUSES).optional(), replied: z.boolean().optional() })
  .refine((body) => body.status !== undefined || body.replied !== undefined, { message: "Nothing to change", path: ["status"] })
  .meta({ id: "UpdateContactMessageRequest" });

export const bulkContactMessagesRequestContract = z
  .object({ ids: z.array(z.uuid()).min(1).max(100), action: z.enum(["read", "archive"]) })
  .meta({ id: "BulkContactMessagesRequest" });

export const bulkResultContract = z.object({ updated: z.number().int(), skipped: z.number().int() }).meta({ id: "BulkResult" });

export const inboxCountsContract = z
  .object({ messages: z.number().int().optional(), questions: z.number().int().optional(), requests: z.number().int().optional() })
  .meta({ id: "InboxCounts" });

export const READER_DATA_KINDS = ["contact_message", "proofreading_request"] as const;

export const findReaderDataQueryContract = z.object({ q: z.string().trim().min(3).max(200), requestId: z.uuid().optional() });

export const readerDataMatchContract = z
  .object({ kind: z.enum(READER_DATA_KINDS), id: z.uuid(), summary: z.string(), createdAt: z.iso.datetime() })
  .meta({ id: "ReaderDataMatch" });

export const deleteReaderDataRequestContract = z
  .object({ items: z.array(z.object({ kind: z.enum(READER_DATA_KINDS), id: z.uuid() })).min(1).max(200), requestId: z.uuid().optional() })
  .meta({ id: "DeleteReaderDataRequest" });

export const deleteReaderDataResultContract = z.object({ deleted: z.object({ contact_message: z.number().int().optional(), proofreading_request: z.number().int().optional() }) }).meta({ id: "DeleteReaderDataResult" });

export type ContactMessageType = (typeof CONTACT_MESSAGE_TYPES)[number];
export type InboxStatusDto = (typeof INBOX_STATUSES)[number];
export type SendContactMessageRequestDto = z.input<typeof sendContactMessageRequestContract>;
export type ContactMessageDto = z.infer<typeof contactMessageContract>;
export type ContactMessageListItemDto = z.infer<typeof contactMessageListItemContract>;
export type ContactMessagesQueryDto = { status?: InboxStatusDto; type?: ContactMessageType; spam?: boolean; q?: string; page?: number; pageSize?: number };
export type ContactMessagesMeta = { page: number; pageSize: number; total: number; unread: number };
export type UpdateContactMessageRequestDto = z.infer<typeof updateContactMessageRequestContract>;
export type BulkContactMessagesRequestDto = z.infer<typeof bulkContactMessagesRequestContract>;
export type BulkResultDto = z.infer<typeof bulkResultContract>;
export type InboxCountsDto = z.infer<typeof inboxCountsContract>;
export type ReaderDataKindDto = (typeof READER_DATA_KINDS)[number];
export type ReaderDataMatchDto = z.infer<typeof readerDataMatchContract>;
export type DeleteReaderDataRequestDto = z.infer<typeof deleteReaderDataRequestContract>;
export type DeleteReaderDataResultDto = z.infer<typeof deleteReaderDataResultContract>;
