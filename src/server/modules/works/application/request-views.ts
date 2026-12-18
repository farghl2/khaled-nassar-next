import type { ReplyLinks } from "@/server/platform/inbox/contact-method";
import type { ProofreadingRequest } from "../domain/proofreading-request";
import type { SampleFile } from "./ports/works-ports";

export type SampleView = { state: "attached"; fileName: string; bytes: number; mimeType: string } | { state: "deleted"; deletedAt: string } | { state: "none" };

export type ProofreadingRequestView = {
  id: string;
  name: string;
  contact: string;
  contactKind: string;
  bookTitle: string;
  bookLanguage: string;
  wordCount: number | null;
  kinds: string[];
  deadline: string | null;
  note: string | null;
  language: string;
  status: string;
  suspectedSpam: boolean;
  repliedAt: string | null;
  statusChangedAt: string;
  createdAt: string;
  replyLinks: ReplyLinks;
  sample: SampleView;
};

export type ProofreadingRequestListItem = Omit<ProofreadingRequestView, "note" | "replyLinks" | "sample"> & { hasSample: boolean };

function sampleView(request: ProofreadingRequest, files: Map<string, SampleFile>): SampleView {
  const { sampleMediaId, sampleDeletedAt } = request.props;
  if (sampleDeletedAt) return { state: "deleted", deletedAt: sampleDeletedAt.toISOString() };
  const file = sampleMediaId ? files.get(sampleMediaId) : undefined;
  return file ? { state: "attached", fileName: file.fileName, bytes: file.bytes, mimeType: file.mimeType } : { state: "none" };
}

export function requestListItem(request: ProofreadingRequest): ProofreadingRequestListItem {
  const p = request.props;
  return {
    id: p.id,
    name: p.name,
    contact: p.contact,
    contactKind: p.contactKind,
    bookTitle: p.bookTitle,
    bookLanguage: p.bookLanguage,
    wordCount: p.wordCount,
    kinds: p.kinds,
    deadline: p.deadline,
    language: p.language,
    status: p.status,
    suspectedSpam: p.suspectedSpam,
    repliedAt: p.repliedAt?.toISOString() ?? null,
    statusChangedAt: p.statusChangedAt.toISOString(),
    createdAt: p.createdAt.toISOString(),
    hasSample: p.sampleMediaId !== null,
  };
}

export function requestView(request: ProofreadingRequest, files: Map<string, SampleFile>): ProofreadingRequestView {
  const { hasSample: _hasSample, ...item } = requestListItem(request);
  return { ...item, note: request.props.note, replyLinks: request.replyLinks, sample: sampleView(request, files) };
}
