import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { InvalidInputError } from "@/server/platform/errors/application-errors";
import { requireOwner, type Actor } from "@/server/platform/permissions/actor";
import { parseContactMethod } from "../domain/contact-method";
import type { ContactMessageRepository } from "../domain/contact-message-repository";
import type { ReaderDataKind, ReaderDataMatch, ReaderDataProvider, ReaderDataTerm } from "./ports/reader-data-provider";

/** At most this many matches per kind: enough for one reader, small enough to read. */
const MATCHES_PER_KIND = 100;
export const MAX_DELETE_ITEMS = 200;

export type ReaderDataMatchView = { kind: ReaderDataKind; id: string; summary: string; createdAt: string };

/**
 * What a search term stands for (spec 09 §3.7): an email (lowercased) or a phone in any written form
 * (normalised like stored contacts), or else a name or a handle.
 */
export function readerDataTerm(input: string): ReaderDataTerm {
  const text = input.trim();
  if (text.length < 3 || text.length > 200) throw new InvalidInputError("VALIDATION_FAILED", "Type 3 to 200 characters", { q: ["length"] });
  const method = parseContactMethod(text);
  return method.kind === "other" ? { contacts: [method.value], name: text } : { contacts: [method.value], name: null };
}

/** GET /api/reader-data (T-LEGAL-02, F-S07): owner only (§2.9). The request message itself is left out. */
export class FindReaderData {
  constructor(private readonly providers: readonly ReaderDataProvider[]) {}

  async execute(actor: Actor, input: { q: string; requestId?: string }): Promise<ReaderDataMatchView[]> {
    requireOwner(actor);
    const term = readerDataTerm(input.q);
    const found = await Promise.all(this.providers.map((provider) => provider.find(term, MATCHES_PER_KIND)));
    return found
      .flat()
      .filter((match) => !(match.kind === "contact_message" && match.id === input.requestId))
      .map((match: ReaderDataMatch) => ({ kind: match.kind, id: match.id, summary: match.summary, createdAt: match.createdAt.toISOString() }));
  }
}

/**
 * POST /api/reader-data/delete: deletes the ticked items of every kind in one transaction, writes one audit
 * entry with counts only (never the term or the data), then marks the request message done (§3.7).
 */
export class DeleteReaderData {
  constructor(
    private readonly providers: readonly ReaderDataProvider[],
    private readonly messages: ContactMessageRepository,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { items: readonly { kind: ReaderDataKind; id: string }[]; requestId?: string }): Promise<{ deleted: Partial<Record<ReaderDataKind, number>> }> {
    requireOwner(actor);
    if (input.items.length > MAX_DELETE_ITEMS) throw new InvalidInputError("VALIDATION_FAILED", `At most ${MAX_DELETE_ITEMS} items at a time`, { items: ["too_many"] });
    const now = this.clock.now();
    return this.tx.run(async () => {
      const deleted: Partial<Record<ReaderDataKind, number>> = {};
      for (const provider of this.providers) {
        const ids = [...new Set(input.items.filter((item) => item.kind === provider.kind && item.id !== input.requestId).map((item) => item.id))];
        if (ids.length > 0) deleted[provider.kind] = await provider.delete(ids);
      }
      let requestDone = false;
      if (input.requestId) {
        const request = await this.messages.findById(input.requestId);
        if (request) {
          request.markDone(now);
          await this.messages.save(request);
          requestDone = true;
        }
      }
      await this.audit.record({
        actorId: actor.id,
        action: "reader_data_deleted",
        entityType: "reader_data",
        ...(requestDone && input.requestId ? { entityId: input.requestId } : {}),
        details: { counts: deleted, ...(requestDone ? { requestId: input.requestId } : {}) },
      });
      return { deleted };
    });
  }
}

/** Contact messages as reader data: found by contact or name, summarised by type and name. */
export class ContactMessagesReaderData implements ReaderDataProvider {
  readonly kind = "contact_message" as const;

  constructor(private readonly messages: ContactMessageRepository) {}

  async find(term: ReaderDataTerm, limit: number): Promise<ReaderDataMatch[]> {
    const rows = await this.messages.findReaderData({ contacts: term.contacts, name: term.name, limit });
    return rows.map((row) => ({ kind: this.kind, id: row.id, summary: `${row.name} · ${row.contact} · ${row.type}`, createdAt: row.createdAt }));
  }

  delete(ids: readonly string[]): Promise<number> {
    return this.messages.deleteMany(ids);
  }
}
