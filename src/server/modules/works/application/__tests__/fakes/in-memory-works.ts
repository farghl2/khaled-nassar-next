import { InvalidInputError } from "@/server/platform/errors/application-errors";
import type { ProofreadingRequest } from "../../../domain/proofreading-request";
import type { ProofreadingRequestFilter, ProofreadingRequestMatch, ProofreadingRequestRepository, PublicWorkFilter, ReviewRepository, WorkRepository } from "../../../domain/repositories";
import type { RequestCutoffs } from "../../../domain/retention";
import type { Review } from "../../../domain/review";
import type { Work } from "../../../domain/work";
import { SampleUploadInvalidError } from "../../../domain/works-errors";
import type { CoverImage, PublicUploadStart, RequestAlerts, SampleFile, WorkMedia } from "../../ports/works-ports";

/** The upload ids FakeWorkMedia hands out, in order: 1, 2, … */
export const sampleUploadId = (n: number) => `00000000-0000-7000-9000-${String(n).padStart(12, "0")}`;

const byPosition = <T extends { props: { position: number } }>(a: T, b: T) => a.props.position - b.props.position;

export class InMemoryReviews implements ReviewRepository {
  rows = new Map<string, Review>();

  async save(review: Review) {
    this.rows.set(review.id, review);
  }
  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }
  async listAll() {
    return [...this.rows.values()].sort((a, b) => Number(b.props.isPinned) - Number(a.props.isPinned) || byPosition(a, b));
  }
  async listVisible(limit?: number) {
    const visible = (await this.listAll()).filter((review) => review.isVisible && review.props.hasPermission);
    return limit === undefined ? visible : visible.slice(0, limit);
  }
  async shiftDown() {
    for (const review of this.rows.values()) review.props.position += 1;
  }
  async setPositions(ids: readonly string[]) {
    ids.forEach((id, index) => {
      const review = this.rows.get(id);
      if (review) review.props.position = index;
    });
  }
  async unpinOthers(exceptId: string) {
    for (const review of this.rows.values()) if (review.id !== exceptId) review.props.isPinned = false;
  }
  async countForWork(workId: string) {
    return [...this.rows.values()].filter((review) => review.props.workId === workId).length;
  }
  async countByWork() {
    const counts = new Map<string, number>();
    for (const review of this.rows.values()) if (review.props.workId) counts.set(review.props.workId, (counts.get(review.props.workId) ?? 0) + 1);
    return counts;
  }
  async delete(id: string) {
    this.rows.delete(id);
  }
}

export class InMemoryWorks implements WorkRepository {
  rows = new Map<string, Work>();

  /** Deleting a work unlinks its reviews, as `ON DELETE SET NULL` does. */
  constructor(private readonly reviews?: InMemoryReviews) {}

  async save(work: Work) {
    this.rows.set(work.id, work);
  }
  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }
  async listAll() {
    return [...this.rows.values()].sort(byPosition);
  }
  async listVisible(filter: PublicWorkFilter) {
    return (await this.listAll())
      .filter((work) => work.props.isVisible && (!filter.kind || work.props.kinds.includes(filter.kind)) && (!filter.bookLanguage || work.props.bookLanguage === filter.bookLanguage))
      .sort((a, b) => Number(b.props.isFeatured) - Number(a.props.isFeatured) || byPosition(a, b));
  }
  async shiftDown() {
    for (const work of this.rows.values()) work.props.position += 1;
  }
  async setPositions(ids: readonly string[]) {
    ids.forEach((id, index) => {
      const work = this.rows.get(id);
      if (work) work.props.position = index;
    });
  }
  async delete(id: string) {
    this.rows.delete(id);
    for (const review of this.reviews?.rows.values() ?? []) if (review.props.workId === id) review.unlinkWork();
  }
}

export class InMemoryRequests implements ProofreadingRequestRepository {
  rows = new Map<string, ProofreadingRequest>();

  async save(request: ProofreadingRequest) {
    this.rows.set(request.id, request);
  }
  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }
  async findByIds(ids: readonly string[]) {
    return ids.flatMap((id) => (this.rows.has(id) ? [this.rows.get(id) as ProofreadingRequest] : []));
  }
  async list(filter: ProofreadingRequestFilter) {
    const q = filter.q?.toLowerCase();
    const items = [...this.rows.values()]
      .filter((r) => r.props.suspectedSpam === filter.spam && (!filter.status || r.status === filter.status))
      .filter((r) => !q || `${r.props.name} ${r.props.contact} ${r.props.bookTitle}`.toLowerCase().includes(q))
      .sort((a, b) => b.props.createdAt.getTime() - a.props.createdAt.getTime());
    return { items: items.slice((filter.page - 1) * filter.pageSize, filter.page * filter.pageSize), total: items.length };
  }
  async countUnread() {
    return [...this.rows.values()].filter((r) => r.status === "unread" && !r.props.suspectedSpam).length;
  }
  async delete(id: string) {
    this.rows.delete(id);
  }
  async findReaderData(input: { contacts: readonly string[]; name: string | null; limit: number }): Promise<ProofreadingRequestMatch[]> {
    return [...this.rows.values()]
      .filter((r) => input.contacts.includes(r.props.contact) || (input.name !== null && r.props.name.toLowerCase().includes(input.name.toLowerCase())))
      .slice(0, input.limit)
      .map((r) => ({ id: r.id, name: r.props.name, contact: r.props.contact, bookTitle: r.props.bookTitle, createdAt: r.props.createdAt }));
  }
  async listExpired(cutoffs: RequestCutoffs, limit: number) {
    return [...this.rows.values()]
      .filter((r) => (r.props.suspectedSpam ? r.props.createdAt < cutoffs.spamBefore : r.status === "archived" ? r.props.statusChangedAt < cutoffs.archivedBefore : r.props.createdAt < cutoffs.receivedBefore))
      .slice(0, limit);
  }
  async listWithExpiredSample(archivedBefore: Date, limit: number) {
    return [...this.rows.values()].filter((r) => r.status === "archived" && r.props.sampleMediaId !== null && r.props.statusChangedAt < archivedBefore).slice(0, limit);
  }
}

/** The media module as the works module sees it: covers by id, uploads by token, recorded calls. */
export class FakeWorkMedia implements WorkMedia {
  covers_ = new Map<string, CoverImage>();
  usage: { workId: string; mediaIds: readonly string[] }[] = [];
  uploads = new Map<string, { token: string; file: SampleFile }>();
  files = new Map<string, SampleFile>();
  deleted: string[] = [];
  started: { fileName: string; contentType: string; bytes: number }[] = [];

  addCover(id: string): CoverImage {
    const cover = { id, url: `https://media.example/${id}.jpg`, width: 800, height: 1200, altAr: "غلاف", altEn: null };
    this.covers_.set(id, cover);
    return cover;
  }
  async assertCoverUsable(mediaId: string) {
    if (!this.covers_.has(mediaId)) throw new InvalidInputError("MEDIA_NOT_FOUND", "No media");
  }
  async covers(mediaIds: readonly string[]) {
    return new Map(mediaIds.flatMap((id) => (this.covers_.has(id) ? [[id, this.covers_.get(id) as CoverImage] as const] : [])));
  }
  async recordCover(workId: string, mediaIds: readonly string[]) {
    this.usage.push({ workId, mediaIds });
  }
  async startSampleUpload(input: { fileName: string; contentType: string; bytes: number }): Promise<PublicUploadStart> {
    this.started.push(input);
    const uploadId = sampleUploadId(this.started.length);
    this.uploads.set(uploadId, { token: `token-${this.started.length}`, file: { mediaId: uploadId, fileName: input.fileName, bytes: input.bytes, mimeType: input.contentType } });
    return { uploadId, uploadUrl: `https://r2.example/${uploadId}`, headers: {}, expiresAt: "2026-12-18T10:15:00.000Z", uploadToken: `token-${this.started.length}` };
  }
  async completeSampleUpload(input: { uploadId: string; uploadToken: string }) {
    const upload = this.uploads.get(input.uploadId);
    if (!upload || upload.token !== input.uploadToken) throw new SampleUploadInvalidError();
    this.uploads.delete(input.uploadId);
    this.files.set(input.uploadId, upload.file);
    return input.uploadId;
  }
  async sampleFiles(mediaIds: readonly string[]) {
    return new Map(mediaIds.flatMap((id) => (this.files.has(id) ? [[id, this.files.get(id) as SampleFile] as const] : [])));
  }
  async sampleDownload(mediaId: string, fileName: string) {
    return { url: `https://r2.example/private/${mediaId}?name=${encodeURIComponent(fileName)}`, expiresAt: "2026-12-18T10:05:00.000Z" };
  }
  async deleteSample(mediaId: string) {
    this.deleted.push(mediaId);
  }
}

export class RecordingRefresh {
  calls = 0;
  async worksChanged() {
    this.calls += 1;
  }
}

export class RecordingRequestAlerts implements RequestAlerts {
  alerts: { id: string }[] = [];
  fail = false;
  async newProofreadingRequest(input: { id: string }) {
    if (this.fail) throw new Error("mail down");
    this.alerts.push(input);
  }
}
