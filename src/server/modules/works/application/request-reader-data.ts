import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { ProofreadingRequestRepository } from "../domain/repositories";
import { requestCutoffs, sampleCutoff } from "../domain/retention";
import type { WorkMedia } from "./ports/works-ports";

/** The shape "Find and delete reader data" asks of every kind (spec 09 §3.5; the readers module's port). */
type Term = { contacts: readonly string[]; name: string | null };
type Match = { kind: "proofreading_request"; id: string; summary: string; createdAt: Date };

/** Proofreading requests as reader data: found by contact or name; deleting removes the sample too. */
export class ProofreadingRequestsReaderData {
  readonly kind = "proofreading_request" as const;

  constructor(
    private readonly requests: ProofreadingRequestRepository,
    private readonly media: WorkMedia,
  ) {}

  async find(term: Term, limit: number): Promise<Match[]> {
    const rows = await this.requests.findReaderData({ contacts: term.contacts, name: term.name, limit });
    return rows.map((row) => ({ kind: this.kind, id: row.id, summary: `${row.name} · ${row.contact} · ${row.bookTitle}`, createdAt: row.createdAt }));
  }

  /** Joins the caller's transaction. */
  async delete(ids: readonly string[]): Promise<number> {
    const found = await this.requests.findByIds(ids);
    for (const request of found) {
      await this.requests.delete(request.id);
      if (request.props.sampleMediaId) await this.media.deleteSample(request.props.sampleMediaId);
    }
    return found.length;
  }
}

const BATCH = 500;

/**
 * The nightly retention run for requests (spec 10 §2.5), called from spec 09's `purge-reader-data`: expired
 * requests go with their samples; samples of requests archived 90 days ago go and the request stays.
 */
export class PurgeExpiredProofreadingRequests {
  constructor(
    private readonly requests: ProofreadingRequestRepository,
    private readonly media: WorkMedia,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<{ proofreadingRequests: number; proofreadingSamples: number }> {
    const now = this.clock.now();
    const expired = await this.requests.listExpired(requestCutoffs(now), BATCH);
    const oldSamples = await this.requests.listWithExpiredSample(sampleCutoff(now), BATCH);
    await this.tx.run(async () => {
      for (const request of expired) {
        await this.requests.delete(request.id);
        if (request.props.sampleMediaId) await this.media.deleteSample(request.props.sampleMediaId);
      }
      const gone = new Set(expired.map((request) => request.id));
      for (const request of oldSamples.filter((item) => !gone.has(item.id))) {
        if (request.props.sampleMediaId) await this.media.deleteSample(request.props.sampleMediaId);
        request.sampleDeleted(now);
        await this.requests.save(request);
      }
    });
    const samples = oldSamples.filter((request) => !expired.some((item) => item.id === request.id)).length;
    if (expired.length + samples > 0) {
      await this.audit.record({ actorId: null, action: "reader_data_purged", entityType: "reader_data", details: { counts: { proofreading_request: expired.length, proofreading_sample: samples } } });
    }
    return { proofreadingRequests: expired.length, proofreadingSamples: samples };
  }
}
