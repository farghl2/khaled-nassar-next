import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { Section as SectionRow } from "@/server/platform/database/generated/client";
import { Section } from "../domain/section";
import type { SectionRepository } from "../domain/section-repository";

function toDomain(row: SectionRow): Section {
  return new Section({
    id: row.id,
    slug: row.slug,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    nameArKey: row.nameArKey,
    nameEnKey: row.nameEnKey,
    descriptionAr: row.descriptionAr,
    descriptionEn: row.descriptionEn,
    menuPosition: row.menuPosition,
    deletedAt: row.deletedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

/** Sections in PostgreSQL (spec 04 §6). Joins the caller's transaction when there is one. */
export class PrismaSectionRepository implements SectionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async findById(id: string): Promise<Section | null> {
    const row = await this.db.section.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findBySlug(slug: string): Promise<Section | null> {
    const row = await this.db.section.findUnique({ where: { slug } });
    return row ? toDomain(row) : null;
  }

  async findLive(): Promise<Section[]> {
    const rows = await this.db.section.findMany({ where: { deletedAt: null }, orderBy: [{ menuPosition: "asc" }, { nameEn: "asc" }] });
    return rows.map(toDomain);
  }

  async slugExists(slug: string, excludeId?: string): Promise<boolean> {
    const count = await this.db.section.count({ where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) } });
    return count > 0;
  }

  async findLiveIdByNameKey(language: "ar" | "en", key: string, excludeId?: string): Promise<string | null> {
    const row = await this.db.section.findFirst({
      where: {
        deletedAt: null,
        ...(language === "ar" ? { nameArKey: key } : { nameEnKey: key }),
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
    return row?.id ?? null;
  }

  async nextMenuPosition(): Promise<number> {
    const result = await this.db.section.aggregate({ where: { deletedAt: null }, _max: { menuPosition: true } });
    return (result._max.menuPosition ?? 0) + 1;
  }

  async save(section: Section): Promise<void> {
    const { id, createdAt, ...data } = section.props;
    await this.db.section.upsert({ where: { id }, create: { id, createdAt, ...data }, update: data });
  }

  async saveOrder(sections: readonly Section[]): Promise<void> {
    for (const section of sections) {
      await this.db.section.update({
        where: { id: section.props.id },
        data: { menuPosition: section.props.menuPosition, updatedAt: section.props.updatedAt },
      });
    }
  }
}
