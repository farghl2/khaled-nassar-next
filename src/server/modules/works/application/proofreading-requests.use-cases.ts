import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { canMoveInbox, type InboxStatus } from "@/server/platform/inbox/inbox-status";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ProofreadingRequest } from "../domain/proofreading-request";
import type { ProofreadingRequestRepository } from "../domain/repositories";
import { ProofreadingRequestNotFoundError, SampleDeletedError } from "../domain/works-errors";
import type { WorkMedia } from "./ports/works-ports";
import { requestListItem, requestView, type ProofreadingRequestListItem, type ProofreadingRequestView } from "./request-views";

/** Proofreading requests need the `requests` permission (A-INBOX-01, Audience group). */
const REQUESTS = "requests" as const;
export const MAX_BULK = 100;

export type RequestsDeps = { requests: ProofreadingRequestRepository; media: WorkMedia; audit: AuditLog; tx: TransactionRunner; clock: ClockPort };

async function load(requests: ProofreadingRequestRepository, id: string): Promise<ProofreadingRequest> {
  const found = await requests.findById(id);
  if (!found) throw new ProofreadingRequestNotFoundError();
  return found;
}

async function viewOf(deps: RequestsDeps, request: ProofreadingRequest): Promise<ProofreadingRequestView> {
  const id = request.props.sampleMediaId;
  return requestView(request, await deps.media.sampleFiles(id ? [id] : []));
}

/** The inbox's "Proofreading requests" tab count (spec 09 §3.5): unread, never suspected spam. */
export class ProofreadingRequestsCounter {
  readonly kind = "requests" as const;
  readonly permission = REQUESTS;

  constructor(private readonly requests: ProofreadingRequestRepository) {}

  countUnread(): Promise<number> {
    return this.requests.countUnread();
  }
}

export type ListRequestsInput = { status?: InboxStatus; spam?: boolean; q?: string; page: number; pageSize: number };

/** GET /api/proofreading-requests: newest first, with the unread count. */
export class ListProofreadingRequests {
  constructor(private readonly requests: ProofreadingRequestRepository) {}

  async execute(actor: Actor, input: ListRequestsInput): Promise<{ items: ProofreadingRequestListItem[]; meta: { page: number; pageSize: number; total: number; unread: number } }> {
    requirePermission(actor, REQUESTS);
    const q = input.q?.trim();
    const [{ items, total }, unread] = await Promise.all([
      this.requests.list({ spam: input.spam ?? false, page: input.page, pageSize: input.pageSize, ...(input.status ? { status: input.status } : {}), ...(q ? { q } : {}) }),
      this.requests.countUnread(),
    ]);
    return { items: items.map(requestListItem), meta: { page: input.page, pageSize: input.pageSize, total, unread } };
  }
}

/** GET /api/proofreading-requests/{id}: the request with reply links and its sample's name and size. */
export class GetProofreadingRequest {
  constructor(private readonly deps: RequestsDeps) {}

  async execute(actor: Actor, input: { id: string }): Promise<ProofreadingRequestView> {
    requirePermission(actor, REQUESTS);
    return viewOf(this.deps, await load(this.deps.requests, input.id));
  }
}

/** PATCH /api/proofreading-requests/{id}: status and "replied", logged with the id and statuses only. */
export class UpdateProofreadingRequest {
  constructor(private readonly deps: RequestsDeps) {}

  async execute(actor: Actor, input: { id: string; status?: InboxStatus; replied?: boolean }): Promise<ProofreadingRequestView> {
    requirePermission(actor, REQUESTS);
    const now = this.deps.clock.now();
    const request = await this.deps.tx.run(async () => {
      const found = await load(this.deps.requests, input.id);
      const from = found.status;
      if (input.replied === true) found.markReplied(now);
      if (input.replied === false) found.clearReplied();
      if (input.status) found.moveTo(input.status, now);
      await this.deps.requests.save(found);
      await this.deps.audit.record({ actorId: actor.id, action: "proofreading_request_updated", entityType: "proofreading_request", entityId: found.id, details: { from, to: found.status } });
      return found;
    });
    return viewOf(this.deps, request);
  }
}

/** POST /api/proofreading-requests/bulk: "Mark read" (unread only) or "Archive"; others skipped. */
export class BulkUpdateProofreadingRequests {
  constructor(private readonly deps: RequestsDeps) {}

  async execute(actor: Actor, input: { ids: readonly string[]; action: "read" | "archive" }): Promise<{ updated: number; skipped: number }> {
    requirePermission(actor, REQUESTS);
    const ids = [...new Set(input.ids)].slice(0, MAX_BULK);
    const target: InboxStatus = input.action === "read" ? "read" : "archived";
    const now = this.deps.clock.now();
    return this.deps.tx.run(async () => {
      const found = await this.deps.requests.findByIds(ids);
      const movable = found.filter((request) => (input.action === "read" ? request.status === "unread" : canMoveInbox(request.status, target)));
      for (const request of movable) {
        request.moveTo(target, now);
        await this.deps.requests.save(request);
      }
      if (movable.length > 0) await this.deps.audit.record({ actorId: actor.id, action: "proofreading_requests_bulk_updated", entityType: "proofreading_request", details: { to: target, ids: movable.map((request) => request.id) } });
      return { updated: movable.length, skipped: ids.length - movable.length };
    });
  }
}

/** DELETE /api/proofreading-requests/{id}: the request and its sample. Logged with the id only. */
export class DeleteProofreadingRequest {
  constructor(private readonly deps: RequestsDeps) {}

  async execute(actor: Actor, input: { id: string }): Promise<void> {
    requirePermission(actor, REQUESTS);
    await this.deps.tx.run(async () => {
      const request = await load(this.deps.requests, input.id);
      await this.deps.requests.delete(request.id);
      if (request.props.sampleMediaId) await this.deps.media.deleteSample(request.props.sampleMediaId);
      await this.deps.audit.record({ actorId: actor.id, action: "proofreading_request_deleted", entityType: "proofreading_request", entityId: request.id });
    });
  }
}

/** POST /api/proofreading-requests/{id}/sample-link: a 5-minute download, for `requests` (not `media`). */
export class GetSampleDownload {
  constructor(private readonly deps: RequestsDeps) {}

  async execute(actor: Actor, input: { id: string }): Promise<{ url: string; expiresAt: string }> {
    requirePermission(actor, REQUESTS);
    const request = await load(this.deps.requests, input.id);
    if (request.props.sampleDeletedAt) throw new SampleDeletedError();
    const mediaId = request.props.sampleMediaId;
    const file = mediaId ? (await this.deps.media.sampleFiles([mediaId])).get(mediaId) : undefined;
    if (!mediaId || !file) throw new ProofreadingRequestNotFoundError();
    const extension = file.fileName.includes(".") ? file.fileName.slice(file.fileName.lastIndexOf(".")) : "";
    const link = await this.deps.media.sampleDownload(mediaId, `sample-${request.props.bookTitle.slice(0, 60)}${extension}`);
    await this.deps.audit.record({ actorId: actor.id, action: "proofreading_sample_downloaded", entityType: "proofreading_request", entityId: request.id });
    return link;
  }
}
