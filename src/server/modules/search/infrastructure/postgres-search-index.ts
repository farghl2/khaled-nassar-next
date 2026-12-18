import { Prisma } from "@/server/platform/database/generated/client";
import type { PrismaClient } from "@/server/platform/database/prisma-client";
import type { IndexedDocument, SearchKind, SearchLanguage, StoredHit } from "../domain/search-document";
import type { IndexedEntry, SearchIndex, SearchQuery } from "../domain/search-index";

/** Arabic is normalised by us and indexed as written ("simple"); English gets stemming ("english"). ADR 010. */
const CONFIG: Record<SearchLanguage, Prisma.Sql> = { ar: Prisma.raw("'simple'::regconfig"), en: Prisma.raw("'english'::regconfig") };
/** Close matches need titles at least this similar (spec 09 §3.8). */
const MIN_SIMILARITY = 0.35;
/** A short term inside a longer title ("اسكن" in "مشاريع الإسكان"). */
const MIN_WORD_SIMILARITY = 0.5;

type HitRow = {
  kind: SearchKind;
  sourceId: string;
  title: string;
  summary: string;
  path: string;
  publishedAt: Date;
  articleType: string | null;
  sectionId: string | null;
  imageMediaId: string | null;
};

const HIT_COLUMNS = Prisma.sql`d."kind"::text AS "kind", d."source_id"::text AS "sourceId", d."title", d."summary", d."path", d."published_at" AS "publishedAt",
  d."article_type"::text AS "articleType", d."section_id"::text AS "sectionId", d."image_media_id"::text AS "imageMediaId"`;

/** Words made by parseSearchTerm, joined as an AND query; only letters and digits ever reach to_tsquery. */
export function tsQueryText(words: readonly string[]): string {
  const safe = words.map((word) => word.replace(/[^\p{L}\p{N}]/gu, "")).filter(Boolean);
  return safe.map((word, index) => (index === safe.length - 1 ? `${word}:*` : word)).join(" & ");
}

/**
 * The search index in PostgreSQL (ADR 010, spec 09 §6): one `search_document` row per item and language,
 * a weighted `tsvector` built from text the application already normalised, `ts_rank_cd` for relevance and
 * `pg_trgm` similarity for close title matches. Raw SQL stays in this file.
 */
export class PostgresSearchIndex implements SearchIndex {
  constructor(private readonly prisma: PrismaClient) {}

  async upsert(id: string, doc: IndexedDocument): Promise<void> {
    const cfg = CONFIG[doc.language];
    const strong = `${doc.normalized.title} ${doc.normalized.tags}`.trim();
    await this.prisma.$executeRaw`
      INSERT INTO "search_document" ("id", "kind", "source_id", "language", "title", "summary", "section_id", "article_type", "tag_names",
        "published_at", "path", "image_media_id", "normalized_title", "document", "normalizer_version", "source_updated_at", "created_at", "updated_at")
      VALUES (${id}::uuid, CAST(${doc.kind} AS "search_kind"), ${doc.sourceId}::uuid, CAST(${doc.language} AS "language"), ${doc.title}, ${doc.summary},
        ${doc.sectionId}::uuid, CAST(${doc.articleType} AS "article_type"), ${doc.tagNames.join(", ")}, ${doc.publishedAt}, ${doc.path},
        ${doc.imageMediaId}::uuid, ${doc.normalized.title},
        setweight(to_tsvector(${cfg}, ${strong}), 'A') || setweight(to_tsvector(${cfg}, ${doc.normalized.summary}), 'B') || setweight(to_tsvector(${cfg}, ${doc.normalized.body}), 'C'),
        ${doc.normalizerVersion}, ${doc.sourceUpdatedAt}, now(), now())
      ON CONFLICT ("kind", "source_id", "language") DO UPDATE SET
        "title" = EXCLUDED."title", "summary" = EXCLUDED."summary", "section_id" = EXCLUDED."section_id", "article_type" = EXCLUDED."article_type",
        "tag_names" = EXCLUDED."tag_names", "published_at" = EXCLUDED."published_at", "path" = EXCLUDED."path", "image_media_id" = EXCLUDED."image_media_id",
        "normalized_title" = EXCLUDED."normalized_title", "document" = EXCLUDED."document", "normalizer_version" = EXCLUDED."normalizer_version",
        "source_updated_at" = EXCLUDED."source_updated_at", "updated_at" = now()`;
  }

  async remove(kind: SearchKind, sourceId: string, language?: SearchLanguage): Promise<number> {
    const { count } = await this.prisma.searchDocument.deleteMany({ where: { kind, sourceId, ...(language ? { language } : {}) } });
    return count;
  }

  private filters(query: { language: SearchLanguage; sectionId?: string; articleType?: string; since?: Date }): Prisma.Sql {
    return Prisma.sql`d."language"::text = ${query.language}
      ${query.sectionId ? Prisma.sql`AND d."section_id" = ${query.sectionId}::uuid` : Prisma.empty}
      ${query.articleType ? Prisma.sql`AND d."article_type"::text = ${query.articleType}` : Prisma.empty}
      ${query.since ? Prisma.sql`AND d."published_at" >= ${query.since}` : Prisma.empty}`;
  }

  async search(query: SearchQuery): Promise<{ items: StoredHit[]; total: number }> {
    const text = tsQueryText(query.words);
    if (!text) return { items: [], total: 0 };
    const tsQuery = Prisma.sql`to_tsquery(${CONFIG[query.language]}, ${text})`;
    const where = Prisma.sql`${this.filters(query)} AND d."document" @@ ${tsQuery}`;
    const [rows, counted] = await Promise.all([
      this.prisma.$queryRaw<HitRow[]>`
        SELECT ${HIT_COLUMNS} FROM "search_document" d WHERE ${where}
        ORDER BY ts_rank_cd(d."document", ${tsQuery}, 32) DESC, d."published_at" DESC, d."source_id" DESC
        LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}`,
      this.prisma.$queryRaw<{ total: number }[]>`SELECT count(*)::int AS total FROM "search_document" d WHERE ${where}`,
    ]);
    return { items: rows, total: counted[0]?.total ?? 0 };
  }

  async closeMatches(query: Omit<SearchQuery, "page" | "pageSize" | "words"> & { text: string; limit: number }): Promise<StoredHit[]> {
    if (!query.text.trim()) return [];
    return this.prisma.$queryRaw<HitRow[]>`
      SELECT ${HIT_COLUMNS} FROM "search_document" d
      WHERE ${this.filters(query)}
        AND (similarity(d."normalized_title", ${query.text}) >= ${MIN_SIMILARITY} OR word_similarity(${query.text}, d."normalized_title") >= ${MIN_WORD_SIMILARITY})
      ORDER BY greatest(similarity(d."normalized_title", ${query.text}), word_similarity(${query.text}, d."normalized_title")) DESC, d."published_at" DESC
      LIMIT ${query.limit}`;
  }

  async entries(kind: SearchKind, language: SearchLanguage): Promise<IndexedEntry[]> {
    return this.prisma.searchDocument.findMany({ where: { kind, language }, select: { sourceId: true, sourceUpdatedAt: true, normalizerVersion: true } });
  }

  async watermark(kind: SearchKind): Promise<Date | null> {
    const row = await this.prisma.searchSyncState.findUnique({ where: { source: kind } });
    return row?.watermark ?? null;
  }

  async saveWatermark(kind: SearchKind, watermark: Date, ranAt: Date): Promise<void> {
    await this.prisma.searchSyncState.upsert({ where: { source: kind }, create: { source: kind, watermark, lastRunAt: ranAt }, update: { watermark, lastRunAt: ranAt } });
  }
}
