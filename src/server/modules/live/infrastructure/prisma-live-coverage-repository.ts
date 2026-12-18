import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { Language } from "../domain/home-pin";
import { LiveCoverage, LiveUpdate, type LiveStatus } from "../domain/live-coverage";
import type { LiveCoverageRepository, LiveListFilter, LiveUpdateCursor } from "../domain/live-coverage-repository";

type CoverageRow = {
  id: string;
  slug: string;
  language: Language;
  title: string;
  pinnedSummary: string;
  summaryUpdatedAt: Date;
  status: LiveStatus;
  articleId: string | null;
  startedAt: Date;
  endedAt: Date | null;
  createdById: string;
  updatedAt: Date;
};

type UpdateRow = { id: string; liveCoverageId: string; clientId: string; text: string; imageId: string | null; isKey: boolean; postedAt: Date; postedById: string; editedAt: Date | null };

const toCoverage = ({ createdById, ...row }: CoverageRow) => new LiveCoverage({ ...row, createdBy: createdById });

const toUpdate = (row: UpdateRow) =>
  new LiveUpdate({ id: row.id, coverageId: row.liveCoverageId, clientId: row.clientId, text: row.text, imageId: row.imageId, isKey: row.isKey, postedAt: row.postedAt, postedBy: row.postedById, editedAt: row.editedAt });

/** Newest first, ties broken by id: the `(live_coverage_id, posted_at DESC, id DESC)` index. */
const NEWEST_FIRST = [{ postedAt: "desc" as const }, { id: "desc" as const }];

/** `live_coverage` and `live_update` (ERD Area 4, spec 06 §6). */
export class PrismaLiveCoverageRepository implements LiveCoverageRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async save(coverage: LiveCoverage): Promise<void> {
    const { createdBy, ...p } = coverage.props;
    const data = { slug: p.slug, language: p.language, title: p.title, pinnedSummary: p.pinnedSummary, summaryUpdatedAt: p.summaryUpdatedAt, status: p.status, articleId: p.articleId, startedAt: p.startedAt, endedAt: p.endedAt, updatedAt: p.updatedAt };
    await this.db.liveCoverage.upsert({ where: { id: p.id }, create: { id: p.id, createdById: createdBy, ...data }, update: data });
  }

  async findById(id: string): Promise<LiveCoverage | null> {
    const row = await this.db.liveCoverage.findUnique({ where: { id } });
    return row ? toCoverage(row) : null;
  }

  async findBySlug(slug: string): Promise<LiveCoverage | null> {
    const row = await this.db.liveCoverage.findUnique({ where: { slug } });
    return row ? toCoverage(row) : null;
  }

  async slugExists(slug: string): Promise<boolean> {
    return (await this.db.liveCoverage.count({ where: { slug } })) > 0;
  }

  async list(filter: LiveListFilter) {
    const where = { ...(filter.status ? { status: filter.status } : {}), ...(filter.language ? { language: filter.language } : {}) };
    const [rows, total] = await Promise.all([
      this.db.liveCoverage.findMany({ where, orderBy: [{ startedAt: "desc" }, { id: "desc" }], skip: (filter.page - 1) * filter.pageSize, take: filter.pageSize, include: { _count: { select: { updates: true } } } }),
      this.db.liveCoverage.count({ where }),
    ]);
    return { items: rows.map(({ _count, ...row }) => ({ coverage: toCoverage(row), updates: _count.updates })), total };
  }

  async listForSitemap(language: Language): Promise<LiveCoverage[]> {
    return (await this.db.liveCoverage.findMany({ where: { language }, orderBy: { startedAt: "desc" } })).map(toCoverage);
  }

  async saveUpdate(update: LiveUpdate): Promise<void> {
    const p = update.props;
    const data = { text: p.text, imageId: p.imageId, isKey: p.isKey, editedAt: p.editedAt };
    await this.db.liveUpdate.upsert({
      where: { id: p.id },
      create: { id: p.id, liveCoverageId: p.coverageId, clientId: p.clientId, postedAt: p.postedAt, postedById: p.postedBy, ...data },
      update: data,
    });
  }

  async findUpdate(coverageId: string, updateId: string): Promise<LiveUpdate | null> {
    const row = await this.db.liveUpdate.findFirst({ where: { id: updateId, liveCoverageId: coverageId } });
    return row ? toUpdate(row) : null;
  }

  async findUpdateByClientId(clientId: string): Promise<LiveUpdate | null> {
    const row = await this.db.liveUpdate.findUnique({ where: { clientId } });
    return row ? toUpdate(row) : null;
  }

  async deleteUpdate(updateId: string): Promise<void> {
    await this.db.liveUpdate.delete({ where: { id: updateId } });
  }

  async listUpdates(coverageId: string, input: { before?: LiveUpdateCursor; limit: number; keyOnly?: boolean }) {
    const older = input.before ? { OR: [{ postedAt: { lt: input.before.postedAt } }, { postedAt: input.before.postedAt, id: { lt: input.before.id } }] } : {};
    const rows = await this.db.liveUpdate.findMany({
      where: { liveCoverageId: coverageId, ...(input.keyOnly ? { isKey: true } : {}), ...older },
      orderBy: NEWEST_FIRST,
      take: input.limit + 1,
    });
    return { items: rows.slice(0, input.limit).map(toUpdate), hasOlder: rows.length > input.limit };
  }
}
