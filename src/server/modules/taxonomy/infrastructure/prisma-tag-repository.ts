import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { Tag as TagRow } from "@/server/platform/database/generated/client";
import { Tag } from "../domain/tag";
import type { TagListFilter, TagPageRequest, TagRepository, TagSuggestionMatch } from "../domain/tag-repository";

const ALL_LIVE_MAX = 5000;
const SIMILARITY_MIN = 0.3;

/** Escapes LIKE wildcards so a typed "%" or "_" matches itself. */
function likeEscape(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function liveWhere(filter: TagListFilter) {
  return {
    deletedAt: null,
    mergedIntoId: null,
    ...(filter.kind ? { kind: filter.kind } : {}),
    ...(filter.q ? { searchText: { contains: filter.q } } : {}),
  };
}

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

  async repointMerged(fromId: string, toId: string): Promise<void> {
    await this.db.tag.updateMany({ where: { mergedIntoId: fromId }, data: { mergedIntoId: toId } });
  }

  async listLive(request: TagPageRequest): Promise<{ items: Tag[]; total: number }> {
    const where = liveWhere(request);
    const [rows, total] = await Promise.all([
      this.db.tag.findMany({
        where,
        orderBy: request.sort === "newest" ? [{ createdAt: "desc" }, { id: "desc" }] : [{ nameEn: "asc" }, { id: "asc" }],
        skip: (request.page - 1) * request.pageSize,
        take: request.pageSize,
      }),
      this.db.tag.count({ where }),
    ]);
    return { items: rows.map(toDomain), total };
  }

  async findAllLive(filter: TagListFilter): Promise<Tag[]> {
    const rows = await this.db.tag.findMany({ where: liveWhere(filter), orderBy: { nameEn: "asc" }, take: ALL_LIVE_MAX });
    return rows.map(toDomain);
  }

  /** Word start (search text, a space or a hyphen before q) first, then pg_trgm word similarity. */
  async suggest(q: string, limit: number, excludeIds: readonly string[]): Promise<TagSuggestionMatch[]> {
    const escaped = likeEscape(q);
    const matches = await this.db.$queryRaw<{ id: string; starts_word: boolean; similarity: number }[]>`
      SELECT id,
             (search_text LIKE ${escaped} || '%' OR search_text LIKE '% ' || ${escaped} || '%' OR search_text LIKE '%-' || ${escaped} || '%') AS starts_word,
             word_similarity(${q}, search_text)::float8 AS similarity
      FROM tag
      WHERE deleted_at IS NULL AND merged_into_id IS NULL
        AND NOT (id = ANY(${[...excludeIds]}::uuid[]))
        AND (search_text LIKE '%' || ${escaped} || '%' OR word_similarity(${q}, search_text) >= ${SIMILARITY_MIN})
      ORDER BY starts_word DESC, similarity DESC, name_en ASC
      LIMIT ${limit}`;
    const tags = new Map((await this.findByIds(matches.map((m) => m.id))).map((tag) => [tag.props.id, tag]));
    return matches.flatMap((m) => {
      const tag = tags.get(m.id);
      return tag ? [{ tag, startsWord: m.starts_word, similarity: m.similarity }] : [];
    });
  }
}
