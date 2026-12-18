import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { ProofreadingRequest as Row } from "@/server/platform/database/generated/client";
import { ProofreadingRequest, type ProofreadingRequestProps } from "../domain/proofreading-request";
import type { ProofreadingRequestFilter, ProofreadingRequestMatch, ProofreadingRequestRepository } from "../domain/repositories";
import type { RequestCutoffs } from "../domain/retention";
import { dateOf, dayOf } from "./prisma-works-repositories";

const toDomain = (row: Row): ProofreadingRequest =>
  ProofreadingRequest.restore({
    id: row.id,
    name: row.name,
    contact: row.contact,
    contactKind: row.contactKind,
    bookTitle: row.bookTitle,
    bookLanguage: row.bookLanguage,
    wordCount: row.wordCount,
    kinds: row.kinds,
    deadline: row.deadline ? dayOf(row.deadline) : null,
    note: row.note,
    sampleMediaId: row.sampleMediaId,
    sampleDeletedAt: row.sampleDeletedAt,
    language: row.language,
    status: row.status,
    suspectedSpam: row.isSuspectedSpam,
    repliedAt: row.repliedAt,
    statusChangedAt: row.statusChangedAt,
    createdAt: row.createdAt,
  });

/** What the inbox search and "Find reader data" match against. */
const searchTextOf = (p: ProofreadingRequestProps) => `${p.name}\n${p.contact}\n${p.bookTitle}`.toLowerCase();

/** Proofreading requests in PostgreSQL (ERD Area 6). Joins the caller's transaction when there is one. */
export class PrismaProofreadingRequestRepository implements ProofreadingRequestRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async save(request: ProofreadingRequest): Promise<void> {
    const p = request.props;
    const data = {
      name: p.name,
      contact: p.contact,
      contactKind: p.contactKind,
      bookTitle: p.bookTitle,
      bookLanguage: p.bookLanguage,
      wordCount: p.wordCount,
      kinds: p.kinds,
      deadline: p.deadline ? dateOf(p.deadline) : null,
      note: p.note,
      sampleMediaId: p.sampleMediaId,
      sampleDeletedAt: p.sampleDeletedAt,
      language: p.language,
      status: p.status,
      isSuspectedSpam: p.suspectedSpam,
      repliedAt: p.repliedAt,
      statusChangedAt: p.statusChangedAt,
      searchText: searchTextOf(p),
    };
    await this.db.proofreadingRequest.upsert({ where: { id: p.id }, create: { id: p.id, createdAt: p.createdAt, ...data }, update: data });
  }

  async findById(id: string): Promise<ProofreadingRequest | null> {
    const row = await this.db.proofreadingRequest.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findByIds(ids: readonly string[]): Promise<ProofreadingRequest[]> {
    if (ids.length === 0) return [];
    return (await this.db.proofreadingRequest.findMany({ where: { id: { in: [...ids] } } })).map(toDomain);
  }

  async list(filter: ProofreadingRequestFilter): Promise<{ items: ProofreadingRequest[]; total: number }> {
    const where = {
      isSuspectedSpam: filter.spam,
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.q ? { searchText: { contains: filter.q.toLowerCase() } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.db.proofreadingRequest.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (filter.page - 1) * filter.pageSize, take: filter.pageSize }),
      this.db.proofreadingRequest.count({ where }),
    ]);
    return { items: rows.map(toDomain), total };
  }

  async countUnread(): Promise<number> {
    return this.db.proofreadingRequest.count({ where: { status: "unread", isSuspectedSpam: false } });
  }

  async delete(id: string): Promise<void> {
    await this.db.proofreadingRequest.deleteMany({ where: { id } });
  }

  async findReaderData(input: { contacts: readonly string[]; name: string | null; limit: number }): Promise<ProofreadingRequestMatch[]> {
    const or = [
      ...(input.contacts.length > 0 ? [{ contact: { in: [...input.contacts] } }] : []),
      ...(input.name ? [{ name: { contains: input.name, mode: "insensitive" as const } }] : []),
    ];
    if (or.length === 0) return [];
    return this.db.proofreadingRequest.findMany({
      where: { OR: or },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: input.limit,
      select: { id: true, name: true, contact: true, bookTitle: true, createdAt: true },
    });
  }

  async listExpired(cutoffs: RequestCutoffs, limit: number): Promise<ProofreadingRequest[]> {
    const rows = await this.db.proofreadingRequest.findMany({
      where: {
        OR: [
          { isSuspectedSpam: true, createdAt: { lt: cutoffs.spamBefore } },
          { isSuspectedSpam: false, status: "archived", statusChangedAt: { lt: cutoffs.archivedBefore } },
          { isSuspectedSpam: false, status: { not: "archived" }, createdAt: { lt: cutoffs.receivedBefore } },
        ],
      },
      orderBy: { createdAt: "asc" },
      take: limit,
    });
    return rows.map(toDomain);
  }

  async listWithExpiredSample(archivedBefore: Date, limit: number): Promise<ProofreadingRequest[]> {
    const rows = await this.db.proofreadingRequest.findMany({
      where: { status: "archived", sampleMediaId: { not: null }, statusChangedAt: { lt: archivedBefore } },
      orderBy: { statusChangedAt: "asc" },
      take: limit,
    });
    return rows.map(toDomain);
  }
}
