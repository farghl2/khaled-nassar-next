import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { StoryFile as StoryFileRow } from "@/server/platform/database/generated/client";
import { normalizeArabic } from "@/server/platform/text/normalize-arabic";
import type { StoryFileListFilter, StoryFileRepository } from "../domain/repositories";
import { StoryFile, type StoryFileStatus } from "../domain/story-file";

function toDomain(row: StoryFileRow): StoryFile {
  return new StoryFile({
    id: row.id,
    slug: row.slug,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    descriptionAr: row.descriptionAr,
    descriptionEn: row.descriptionEn,
    whereAr: row.whereAr,
    whereEn: row.whereEn,
    whereUpdatedAt: row.whereUpdatedAt,
    imageId: row.imageId,
    status: row.status,
    activatedAt: row.activatedAt,
    closedAt: row.closedAt,
    refreshFailedAt: row.refreshFailedAt,
    createdBy: row.createdById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

const STATUS_ORDER: Record<StoryFileStatus, number> = { active: 0, draft: 1, closed: 2 };

/** Story files in PostgreSQL (spec 05 §6). Joins the caller's transaction when there is one. */
export class PrismaStoryFileRepository implements StoryFileRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async findById(id: string): Promise<StoryFile | null> {
    const row = await this.db.storyFile.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findBySlug(slug: string): Promise<StoryFile | null> {
    const row = await this.db.storyFile.findUnique({ where: { slug } });
    return row ? toDomain(row) : null;
  }

  async findByIds(ids: readonly string[]): Promise<StoryFile[]> {
    if (ids.length === 0) return [];
    const rows = await this.db.storyFile.findMany({ where: { id: { in: [...ids] } } });
    return rows.map(toDomain);
  }

  /**
   * A site has a few dozen files at most (spec 05 §6), so the list is filtered and sorted in memory:
   * that keeps the Arabic name matching the same as everywhere else without a search column.
   */
  async list(filter: StoryFileListFilter): Promise<{ items: StoryFile[]; total: number }> {
    const rows = await this.db.storyFile.findMany({ where: filter.status ? { status: filter.status } : {} });
    const needle = filter.text ? normalizeArabic(filter.text) : "";
    const matching = rows
      .filter((row) => !needle || [row.nameAr, row.nameEn, row.slug].some((value) => value && normalizeArabic(value).includes(needle)))
      .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.updatedAt.getTime() - a.updatedAt.getTime());
    const start = (filter.page - 1) * filter.pageSize;
    return { items: matching.slice(start, start + filter.pageSize).map(toDomain), total: matching.length };
  }

  async listPublic(): Promise<StoryFile[]> {
    const rows = await this.db.storyFile.findMany({ where: { status: { in: ["active", "closed"] } }, orderBy: { updatedAt: "desc" } });
    return rows.map(toDomain);
  }

  async slugExists(slug: string, excludeId?: string): Promise<boolean> {
    const count = await this.db.storyFile.count({ where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) } });
    return count > 0;
  }

  async countActive(): Promise<number> {
    return this.db.storyFile.count({ where: { status: "active" } });
  }

  async save(file: StoryFile): Promise<void> {
    const { id, createdAt, createdBy, ...data } = file.props;
    await this.db.storyFile.upsert({ where: { id }, create: { id, createdAt, createdById: createdBy, ...data }, update: data });
  }

  async delete(id: string): Promise<void> {
    await this.db.storyFile.delete({ where: { id } });
  }
}
