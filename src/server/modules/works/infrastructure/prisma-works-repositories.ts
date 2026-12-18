import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { Review as ReviewRow, Work as WorkRow } from "@/server/platform/database/generated/client";
import type { CoverHue } from "@/shared/vocabulary/works";
import { orNull, type BilingualText } from "../domain/bilingual-text";
import type { PublicWorkFilter, ReviewRepository, WorkRepository } from "../domain/repositories";
import { Review } from "../domain/review";
import { Work } from "../domain/work";

const text = (ar: string | null, en: string | null): BilingualText => ({ ar: ar ?? "", en: en ?? "" });
/** A DATE column comes back as midnight UTC. */
export const dayOf = (date: Date): string => date.toISOString().slice(0, 10);
export const dateOf = (day: string): Date => new Date(`${day}T00:00:00Z`);

const workToDomain = (row: WorkRow): Work =>
  Work.restore({
    id: row.id,
    title: text(row.titleAr, row.titleEn),
    author: text(row.authorAr, row.authorEn),
    publisher: text(row.publisherAr, row.publisherEn),
    genre: text(row.genreAr, row.genreEn),
    year: row.year,
    bookLanguage: row.bookLanguage,
    pages: row.pages,
    kinds: row.kinds,
    note: text(row.noteAr, row.noteEn),
    coverMediaId: row.coverMediaId,
    coverHue: row.coverHue as CoverHue,
    link: row.link,
    isVisible: row.isVisible,
    isFeatured: row.isFeatured,
    position: row.position,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });

const WORK_PUBLIC_ORDER = [{ isFeatured: "desc" as const }, { position: "asc" as const }, { id: "asc" as const }];

/** Works in PostgreSQL (ERD Area 7). Joins the caller's transaction when there is one. */
export class PrismaWorkRepository implements WorkRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async save(work: Work): Promise<void> {
    const p = work.props;
    const data = {
      titleAr: orNull(p.title.ar),
      titleEn: orNull(p.title.en),
      authorAr: orNull(p.author.ar),
      authorEn: orNull(p.author.en),
      publisherAr: orNull(p.publisher.ar),
      publisherEn: orNull(p.publisher.en),
      genreAr: orNull(p.genre.ar),
      genreEn: orNull(p.genre.en),
      year: p.year,
      bookLanguage: p.bookLanguage,
      pages: p.pages,
      kinds: p.kinds,
      noteAr: orNull(p.note.ar),
      noteEn: orNull(p.note.en),
      coverMediaId: p.coverMediaId,
      coverHue: p.coverHue,
      link: p.link,
      isVisible: p.isVisible,
      isFeatured: p.isFeatured,
      position: p.position,
      updatedAt: p.updatedAt,
    };
    await this.db.work.upsert({ where: { id: p.id }, create: { id: p.id, createdBy: p.createdBy, createdAt: p.createdAt, ...data }, update: data });
  }

  async findById(id: string): Promise<Work | null> {
    const row = await this.db.work.findUnique({ where: { id } });
    return row ? workToDomain(row) : null;
  }

  async listAll(): Promise<Work[]> {
    return (await this.db.work.findMany({ orderBy: [{ position: "asc" }, { id: "asc" }] })).map(workToDomain);
  }

  async listVisible(filter: PublicWorkFilter): Promise<Work[]> {
    const rows = await this.db.work.findMany({
      where: { isVisible: true, ...(filter.kind ? { kinds: { has: filter.kind } } : {}), ...(filter.bookLanguage ? { bookLanguage: filter.bookLanguage } : {}) },
      orderBy: WORK_PUBLIC_ORDER,
    });
    return rows.map(workToDomain);
  }

  async shiftDown(): Promise<void> {
    await this.db.work.updateMany({ data: { position: { increment: 1 } } });
  }

  async setPositions(ids: readonly string[]): Promise<void> {
    for (const [position, id] of ids.entries()) await this.db.work.update({ where: { id }, data: { position } });
  }

  async delete(id: string): Promise<void> {
    await this.db.work.deleteMany({ where: { id } });
  }
}

const reviewToDomain = (row: ReviewRow): Review =>
  Review.restore({
    id: row.id,
    workId: row.workId,
    reviewerName: text(row.reviewerNameAr, row.reviewerNameEn),
    reviewerRole: text(row.reviewerRoleAr, row.reviewerRoleEn),
    quote: text(row.quoteAr, row.quoteEn),
    reviewDate: dayOf(row.reviewDate),
    hasPermission: row.hasPermission,
    permissionRecordedAt: row.permissionRecordedAt,
    permissionRecordedBy: row.permissionRecordedBy,
    isVisible: row.isVisible,
    isPinned: row.isPinned,
    position: row.position,
    source: row.source,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });

const REVIEW_ORDER = [{ isPinned: "desc" as const }, { position: "asc" as const }, { id: "asc" as const }];

/** Reviews in PostgreSQL (ERD Area 7). */
export class PrismaReviewRepository implements ReviewRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async save(review: Review): Promise<void> {
    const p = review.props;
    const data = {
      workId: p.workId,
      reviewerNameAr: orNull(p.reviewerName.ar),
      reviewerNameEn: orNull(p.reviewerName.en),
      reviewerRoleAr: orNull(p.reviewerRole.ar),
      reviewerRoleEn: orNull(p.reviewerRole.en),
      quoteAr: orNull(p.quote.ar),
      quoteEn: orNull(p.quote.en),
      reviewDate: dateOf(p.reviewDate),
      hasPermission: p.hasPermission,
      permissionRecordedAt: p.permissionRecordedAt,
      permissionRecordedBy: p.permissionRecordedBy,
      isVisible: p.isVisible,
      isPinned: p.isPinned,
      position: p.position,
      updatedAt: p.updatedAt,
    };
    await this.db.review.upsert({ where: { id: p.id }, create: { id: p.id, source: p.source, createdBy: p.createdBy, createdAt: p.createdAt, ...data }, update: data });
  }

  async findById(id: string): Promise<Review | null> {
    const row = await this.db.review.findUnique({ where: { id } });
    return row ? reviewToDomain(row) : null;
  }

  async listAll(): Promise<Review[]> {
    return (await this.db.review.findMany({ orderBy: REVIEW_ORDER })).map(reviewToDomain);
  }

  async listVisible(limit?: number): Promise<Review[]> {
    const rows = await this.db.review.findMany({ where: { isVisible: true, hasPermission: true }, orderBy: REVIEW_ORDER, ...(limit !== undefined ? { take: limit } : {}) });
    return rows.map(reviewToDomain);
  }

  async shiftDown(): Promise<void> {
    await this.db.review.updateMany({ data: { position: { increment: 1 } } });
  }

  async setPositions(ids: readonly string[]): Promise<void> {
    for (const [position, id] of ids.entries()) await this.db.review.update({ where: { id }, data: { position } });
  }

  async unpinOthers(exceptId: string): Promise<void> {
    await this.db.review.updateMany({ where: { isPinned: true, id: { not: exceptId } }, data: { isPinned: false } });
  }

  async countForWork(workId: string): Promise<number> {
    return this.db.review.count({ where: { workId } });
  }

  async countByWork(): Promise<Map<string, number>> {
    const groups = await this.db.review.groupBy({ by: ["workId"], where: { workId: { not: null } }, _count: { _all: true } });
    return new Map(groups.flatMap((group) => (group.workId ? [[group.workId, group._count._all] as const] : [])));
  }

  async delete(id: string): Promise<void> {
    await this.db.review.deleteMany({ where: { id } });
  }
}
