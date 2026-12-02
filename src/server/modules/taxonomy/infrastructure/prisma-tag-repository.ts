import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { Tag as TagRow } from "@/server/platform/database/generated/client";
import { Tag } from "../domain/tag";
import type { TagRepository } from "../domain/tag-repository";

function toDomain(row: TagRow): Tag {
  return new Tag({
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    nameArKey: row.nameArKey,
    nameEnKey: row.nameEnKey,
    searchText: row.searchText,
    wikidataId: row.wikidataId,
    mergedIntoId: row.mergedIntoId,
    mergedAt: row.mergedAt,
    deletedAt: row.deletedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

/** Tags in PostgreSQL (spec 04 §6). Joins the caller's transaction when there is one. */
export class PrismaTagRepository implements TagRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async findById(id: string): Promise<Tag | null> {
    const row = await this.db.tag.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findByIds(ids: readonly string[]): Promise<Tag[]> {
    if (ids.length === 0) return [];
    const rows = await this.db.tag.findMany({ where: { id: { in: [...ids] } } });
    return rows.map(toDomain);
  }

  async findBySlug(slug: string): Promise<Tag | null> {
    const row = await this.db.tag.findUnique({ where: { slug } });
    return row ? toDomain(row) : null;
  }

  async slugExists(slug: string, excludeId?: string): Promise<boolean> {
    const count = await this.db.tag.count({ where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) } });
    return count > 0;
  }

  async findLiveIdByNameKey(language: "ar" | "en", key: string, excludeId?: string): Promise<string | null> {
    const row = await this.db.tag.findFirst({
      where: {
        deletedAt: null,
        mergedIntoId: null,
        ...(language === "ar" ? { nameArKey: key } : { nameEnKey: key }),
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
    return row?.id ?? null;
  }

  async save(tag: Tag): Promise<void> {
    const { id, createdAt, ...data } = tag.props;
    await this.db.tag.upsert({ where: { id }, create: { id, createdAt, ...data }, update: data });
  }
}
