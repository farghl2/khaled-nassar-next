import { Prisma } from "@/server/platform/database/generated/client";
import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import { Page, type PageBlock, type PageKind, type PageRevision, type PublishedPage } from "../domain/page";
import type { PageRepository, PageRevisionRepository } from "../domain/repositories";

type PageRow = Prisma.PageGetPayload<object>;

const blocks = (value: Prisma.JsonValue): PageBlock[] => (Array.isArray(value) ? (value as unknown as PageBlock[]) : []);
const json = (value: unknown) => value as Prisma.InputJsonValue;

function toDomain(row: PageRow): Page {
  return Page.restore({
    id: row.id,
    kind: row.kind,
    slug: row.slug,
    isRequired: row.isRequired,
    status: row.status,
    content: { titleAr: row.titleAr, titleEn: row.titleEn, bodyAr: blocks(row.bodyAr), bodyEn: blocks(row.bodyEn) },
    published: (row.published as unknown as PublishedPage | null) ?? null,
    publishedAt: row.publishedAt,
    contentUpdatedAt: row.contentUpdatedAt,
    deletedAt: row.deletedAt,
    createdBy: row.createdById,
    updatedBy: row.updatedById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

/** page rows (spec 08 §6). Readers' slug lives in the `published` snapshot until the next publish. */
export class PrismaPageRepository implements PageRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async findById(id: string): Promise<Page | null> {
    const row = await this.db.page.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async listLive(): Promise<Page[]> {
    return (await this.db.page.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "asc" } })).map(toDomain);
  }

  async findLiveByKind(kind: PageKind): Promise<Page | null> {
    const row = await this.db.page.findFirst({ where: { kind, deletedAt: null } });
    return row ? toDomain(row) : null;
  }

  async findPublicBySlug(slug: string): Promise<Page | null> {
    const row = await this.db.page.findFirst({ where: { deletedAt: null, status: "published", published: { path: ["slug"], equals: slug } } });
    return row ? toDomain(row) : null;
  }

  async isSlugUsed(slug: string, exceptId?: string): Promise<boolean> {
    const row = await this.db.page.findFirst({
      where: { OR: [{ slug }, { published: { path: ["slug"], equals: slug } }], ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true },
    });
    return row !== null;
  }

  async save(page: Page): Promise<void> {
    const p = page.props;
    const data = {
      kind: p.kind,
      slug: p.slug,
      isRequired: p.isRequired,
      status: p.status,
      titleAr: p.content.titleAr,
      titleEn: p.content.titleEn,
      bodyAr: json(p.content.bodyAr),
      bodyEn: json(p.content.bodyEn),
      published: p.published ? json(p.published) : Prisma.DbNull,
      publishedAt: p.publishedAt,
      contentUpdatedAt: p.contentUpdatedAt,
      deletedAt: p.deletedAt,
      createdById: p.createdBy,
      updatedById: p.updatedBy,
      updatedAt: p.updatedAt,
    };
    await this.db.page.upsert({ where: { id: p.id }, create: { id: p.id, ...data, createdAt: p.createdAt }, update: data });
  }
}

/** page_revision rows: one per publish, unpublish and restore. Never edited. */
export class PrismaPageRevisionRepository implements PageRevisionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  private toDomain(row: Prisma.PageRevisionGetPayload<object>): PageRevision {
    return { id: row.id, pageId: row.pageId, action: row.action, snapshot: row.snapshot as unknown as PublishedPage, createdBy: row.createdById, createdAt: row.createdAt };
  }

  async append(revision: PageRevision): Promise<void> {
    await this.db.pageRevision.create({
      data: { id: revision.id, pageId: revision.pageId, action: revision.action, snapshot: json(revision.snapshot), createdById: revision.createdBy, createdAt: revision.createdAt },
    });
  }

  async find(id: string): Promise<PageRevision | null> {
    const row = await this.db.pageRevision.findUnique({ where: { id } });
    return row ? this.toDomain(row) : null;
  }

  async listForPage(pageId: string, input: { page: number; pageSize: number }) {
    const [rows, total] = await Promise.all([
      this.db.pageRevision.findMany({ where: { pageId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (input.page - 1) * input.pageSize, take: input.pageSize }),
      this.db.pageRevision.count({ where: { pageId } }),
    ]);
    return { items: rows.map((row) => this.toDomain(row)), total };
  }

  async latest(limit: number): Promise<PageRevision[]> {
    const rows = await this.db.pageRevision.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: limit });
    return rows.map((row) => this.toDomain(row));
  }

  count(): Promise<number> {
    return this.db.pageRevision.count();
  }
}
