import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import { BreakingAlert } from "../domain/breaking-alert";
import type { BreakingAlertRepository, BreakingListFilter } from "../domain/breaking-alert-repository";
import type { Language } from "../domain/home-pin";

type BreakingAlertRow = {
  id: string;
  language: Language;
  articleId: string | null;
  liveCoverageId: string | null;
  startsAt: Date;
  endsAt: Date;
  createdById: string | null;
};

const toDomain = (row: BreakingAlertRow) =>
  new BreakingAlert({
    id: row.id,
    language: row.language,
    articleId: row.articleId,
    liveCoverageId: row.liveCoverageId,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    createdBy: row.createdById,
  });

/** Active at `now`: started, not yet ended (`[starts_at, ends_at)`, ADR 016). */
const activeAt = (now: Date) => ({ startsAt: { lte: now }, endsAt: { gt: now } });

/**
 * `breaking_alert` (ERD Area 4, spec 06 §6). The EXCLUDE constraint refuses two overlapping banners in one
 * language, so a replace must end the old banner before the new one is inserted, in one transaction.
 */
export class PrismaBreakingAlertRepository implements BreakingAlertRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async save(alert: BreakingAlert): Promise<void> {
    const p = alert.props;
    await this.db.breakingAlert.upsert({
      where: { id: p.id },
      create: { id: p.id, language: p.language, articleId: p.articleId, liveCoverageId: p.liveCoverageId, startsAt: p.startsAt, endsAt: p.endsAt, createdById: p.createdBy },
      update: { endsAt: p.endsAt, liveCoverageId: p.liveCoverageId },
    });
  }

  async findById(id: string): Promise<BreakingAlert | null> {
    const row = await this.db.breakingAlert.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findActive(language: Language, now: Date, options: { lock?: boolean } = {}): Promise<BreakingAlert | null> {
    if (options.lock) {
      // One lock per language for the rest of the transaction: two publishes at once replace one after the
      // other instead of both finding "no banner" and one failing on the EXCLUDE constraint.
      await this.db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`breaking_alert:${language}`}))`;
    }
    const row = await this.db.breakingAlert.findFirst({ where: { language, ...activeAt(now) }, orderBy: { startsAt: "desc" } });
    return row ? toDomain(row) : null;
  }

  async findActiveByArticle(articleId: string, language: Language, now: Date): Promise<BreakingAlert | null> {
    const row = await this.db.breakingAlert.findFirst({ where: { articleId, language, ...activeAt(now) }, orderBy: { startsAt: "desc" } });
    return row ? toDomain(row) : null;
  }

  async list(filter: BreakingListFilter): Promise<{ items: BreakingAlert[]; total: number }> {
    const where = filter.language ? { language: filter.language } : {};
    const [rows, total] = await Promise.all([
      this.db.breakingAlert.findMany({ where, orderBy: [{ startsAt: "desc" }, { id: "desc" }], skip: (filter.page - 1) * filter.pageSize, take: filter.pageSize }),
      this.db.breakingAlert.count({ where }),
    ]);
    return { items: rows.map(toDomain), total };
  }
}
