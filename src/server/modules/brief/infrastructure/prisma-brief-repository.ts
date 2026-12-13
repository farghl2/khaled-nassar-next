import { randomUUID } from "node:crypto";
import { Prisma } from "@/server/platform/database/generated/client";
import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import { BriefDate } from "../domain/brief-date";
import { BriefChangedError } from "../domain/brief-errors";
import { BriefItem } from "../domain/brief-item";
import type { BriefListFilter, BriefRepository } from "../domain/brief-repository";
import { DailyBrief, type Language } from "../domain/daily-brief";

const WITH_ITEMS = { items: { orderBy: { position: "asc" } } } satisfies Prisma.DailyBriefInclude;
type BriefRow = Prisma.DailyBriefGetPayload<{ include: typeof WITH_ITEMS }>;

const toDay = (date: Date) => date.toISOString().slice(0, 10);
const fromDay = (day: BriefDate) => new Date(`${day.value}T00:00:00Z`);

function toDomain(row: BriefRow): DailyBrief {
  return new DailyBrief({
    id: row.id,
    language: row.language,
    briefDate: BriefDate.of(toDay(row.briefDate)),
    status: row.status,
    items: row.items.map((item) =>
      BriefItem.restore({ position: item.position, articleId: item.articleId, whatHappened: item.whatHappened, whyItMatters: item.whyItMatters, myTake: item.myTake }),
    ),
    scheduledAt: row.scheduledAt,
    publishedAt: row.publishedAt,
    audioMediaId: row.audioMediaId,
    createdBy: row.createdById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

/** Readers see a brief when it is published, or scheduled and due (spec 06 §2.7 A). */
function publicAt(now: Date): Prisma.DailyBriefWhereInput {
  return { OR: [{ status: "published" }, { status: "scheduled", scheduledAt: { lte: now } }] };
}

const NEWEST_FIRST = [{ briefDate: "desc" }, { language: "asc" }] satisfies Prisma.DailyBriefOrderByWithRelationInput[];

/** Daily briefs and their items in PostgreSQL (spec 06 §6). Joins the caller's transaction when there is one. */
export class PrismaBriefRepository implements BriefRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async findById(id: string): Promise<DailyBrief | null> {
    const row = await this.db.dailyBrief.findUnique({ where: { id }, include: WITH_ITEMS });
    return row ? toDomain(row) : null;
  }

  async findByLanguageAndDate(language: Language, date: BriefDate): Promise<DailyBrief | null> {
    const row = await this.db.dailyBrief.findUnique({ where: { language_briefDate: { language, briefDate: fromDay(date) } }, include: WITH_ITEMS });
    return row ? toDomain(row) : null;
  }

  async list(filter: BriefListFilter): Promise<{ items: DailyBrief[]; total: number }> {
    const where: Prisma.DailyBriefWhereInput = {
      ...(filter.language ? { language: filter.language } : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.date ? { briefDate: fromDay(filter.date) } : {}),
    };
    const [rows, total] = await Promise.all([
      this.db.dailyBrief.findMany({ where, include: WITH_ITEMS, orderBy: NEWEST_FIRST, skip: (filter.page - 1) * filter.pageSize, take: filter.pageSize }),
      this.db.dailyBrief.count({ where }),
    ]);
    return { items: rows.map(toDomain), total };
  }

  async findDue(now: Date, options: { ids?: readonly string[]; limit: number }): Promise<DailyBrief[]> {
    if (options.ids && options.ids.length === 0) return [];
    const only = options.ids ? Prisma.sql`AND "id" IN (${Prisma.join(options.ids.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty;
    const due = await this.db.$queryRaw<{ id: string }[]>`
      SELECT "id"::text AS "id" FROM "daily_brief"
      WHERE "status" = 'scheduled' AND "scheduled_at" <= ${now} ${only}
      ORDER BY "scheduled_at" LIMIT ${options.limit}
      FOR UPDATE SKIP LOCKED`;
    if (due.length === 0) return [];
    const rows = await this.db.dailyBrief.findMany({ where: { id: { in: due.map((row) => row.id) } }, include: WITH_ITEMS, orderBy: { scheduledAt: "asc" } });
    return rows.map(toDomain);
  }

  async findPublic(language: Language, date: BriefDate | null, now: Date): Promise<DailyBrief | null> {
    const row = await this.db.dailyBrief.findFirst({
      where: { language, ...(date ? { briefDate: fromDay(date) } : {}), ...publicAt(now) },
      include: WITH_ITEMS,
      orderBy: { briefDate: "desc" },
    });
    return row ? toDomain(row) : null;
  }

  async listPublic(language: Language, now: Date, page: { page: number; pageSize: number }): Promise<{ items: DailyBrief[]; total: number }> {
    const where: Prisma.DailyBriefWhereInput = { language, ...publicAt(now) };
    const [rows, total] = await Promise.all([
      this.db.dailyBrief.findMany({ where, include: WITH_ITEMS, orderBy: { briefDate: "desc" }, skip: (page.page - 1) * page.pageSize, take: page.pageSize }),
      this.db.dailyBrief.count({ where }),
    ]);
    return { items: rows.map(toDomain), total };
  }

  async nextScheduledAt(language: Language, now: Date): Promise<Date | null> {
    const row = await this.db.dailyBrief.findFirst({
      where: { language, status: "scheduled", scheduledAt: { gt: now } },
      orderBy: { scheduledAt: "asc" },
      select: { scheduledAt: true },
    });
    return row?.scheduledAt ?? null;
  }

  async save(brief: DailyBrief, options: { expectedVersion?: Date } = {}): Promise<void> {
    const p = brief.props;
    const data = {
      status: p.status,
      scheduledAt: p.scheduledAt,
      publishedAt: p.publishedAt,
      audioMediaId: p.audioMediaId,
      updatedAt: p.updatedAt,
    };
    const { count } = await this.db.dailyBrief.updateMany({
      where: { id: p.id, ...(options.expectedVersion ? { updatedAt: options.expectedVersion } : {}) },
      data,
    });
    if (count === 0) {
      if (await this.db.dailyBrief.count({ where: { id: p.id } })) throw new BriefChangedError();
      await this.db.dailyBrief.create({
        data: { id: p.id, language: p.language, briefDate: fromDay(p.briefDate), createdById: p.createdBy, createdAt: p.createdAt, ...data },
      });
    }
    // The item list is replaced whole: at most 5 rows, and positions are unique per brief.
    await this.db.briefItem.deleteMany({ where: { briefId: p.id } });
    if (p.items.length > 0) {
      await this.db.briefItem.createMany({ data: p.items.map(({ props: item }) => ({ id: randomUUID(), briefId: p.id, ...item })) });
    }
  }

  async delete(id: string): Promise<void> {
    await this.db.dailyBrief.delete({ where: { id } });
  }
}
