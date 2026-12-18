import { z } from "zod";
import { SAMPLE_CONTENT_TYPES, WORK_KINDS } from "@/shared/vocabulary/works";
import { INBOX_STATUSES } from "./readers.contract";

/**
 * Proofreading requests API (spec 10 §5): the public request form, its sample upload and the inbox tab.
 * The browser imports only the types.
 */

const LANGUAGES = ["ar", "en"] as const;

export const startSampleUploadRequestContract = z
  .object({
    ticket: z.string().max(512),
    fileName: z.string().trim().min(1).max(255),
    contentType: z.enum(SAMPLE_CONTENT_TYPES),
    bytes: z.number().int().min(1),
  })
  .meta({ id: "StartSampleUploadRequest" });

export const sampleUploadContract = z
  .object({ uploadId: z.uuid(), uploadUrl: z.string(), headers: z.record(z.string(), z.string()), expiresAt: z.iso.datetime(), uploadToken: z.string() })
  .meta({ id: "SampleUpload" });

export const submitProofreadingRequestContract = z
  .object({
    name: z.string().max(200),
    contact: z.string().max(400),
    bookTitle: z.string().max(400),
    bookLanguage: z.enum(LANGUAGES),
    wordCount: z.number().int().nullable().optional(),
    kinds: z.array(z.string().max(40)).max(8),
    deadline: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable()
      .optional(),
    note: z.string().max(2000).nullable().optional(),
    sample: z.object({ uploadId: z.uuid(), uploadToken: z.string().max(200) }).nullable().optional(),
    language: z.enum(LANGUAGES),
    ticket: z.string().max(512).default(""),
    /** The hidden honeypot field: always empty for people. */
    website: z.string().max(500).default(""),
  })
  .meta({ id: "SubmitProofreadingRequest" });

const replyLinks = z.object({ email: z.string().optional(), whatsapp: z.string().optional(), call: z.string().optional() });

const requestBase = {
  id: z.uuid(),
  name: z.string(),
  contact: z.string(),
  contactKind: z.enum(["email", "phone", "other"]),
  bookTitle: z.string(),
  bookLanguage: z.enum(LANGUAGES),
  wordCount: z.number().int().nullable(),
  kinds: z.array(z.enum(WORK_KINDS)),
  deadline: z.string().nullable(),
  language: z.enum(LANGUAGES),
  status: z.enum(INBOX_STATUSES),
  suspectedSpam: z.boolean(),
  repliedAt: z.iso.datetime().nullable(),
  statusChangedAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
};

export const proofreadingRequestListItemContract = z.object({ ...requestBase, hasSample: z.boolean() }).meta({ id: "ProofreadingRequestListItem" });

const sample = z.discriminatedUnion("state", [
  z.object({ state: z.literal("attached"), fileName: z.string(), bytes: z.number().int(), mimeType: z.string() }),
  z.object({ state: z.literal("deleted"), deletedAt: z.iso.datetime() }),
  z.object({ state: z.literal("none") }),
]);

export const proofreadingRequestContract = z
  .object({ ...requestBase, note: z.string().nullable(), replyLinks, sample })
  .meta({ id: "ProofreadingRequest" });

export const listProofreadingRequestsQueryContract = z.object({
  status: z.enum(INBOX_STATUSES).optional(),
  spam: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  q: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const updateProofreadingRequestContract = z
  .object({ status: z.enum(INBOX_STATUSES).optional(), replied: z.boolean().optional() })
  .refine((body) => body.status !== undefined || body.replied !== undefined, { message: "Nothing to change", path: ["status"] })
  .meta({ id: "UpdateProofreadingRequest" });

export const bulkProofreadingRequestsContract = z
  .object({ ids: z.array(z.uuid()).min(1).max(100), action: z.enum(["read", "archive"]) })
  .meta({ id: "BulkProofreadingRequests" });

export const sampleLinkContract = z.object({ url: z.string(), expiresAt: z.iso.datetime() }).meta({ id: "SampleLink" });

export type StartSampleUploadRequestDto = z.infer<typeof startSampleUploadRequestContract>;
export type SampleUploadDto = z.infer<typeof sampleUploadContract>;
export type SubmitProofreadingRequestDto = z.input<typeof submitProofreadingRequestContract>;
export type ProofreadingRequestListItemDto = z.infer<typeof proofreadingRequestListItemContract>;
export type ProofreadingRequestDto = z.infer<typeof proofreadingRequestContract>;
export type SampleDto = z.infer<typeof sample>;
export type ProofreadingRequestsQueryDto = { status?: (typeof INBOX_STATUSES)[number]; spam?: boolean; q?: string; page?: number; pageSize?: number };
export type UpdateProofreadingRequestDto = z.infer<typeof updateProofreadingRequestContract>;
export type BulkProofreadingRequestsDto = z.infer<typeof bulkProofreadingRequestsContract>;
export type SampleLinkDto = z.infer<typeof sampleLinkContract>;
