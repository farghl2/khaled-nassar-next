import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { Page, PAGE_TITLE_MAX, type PageBlock, type PageRevisionAction } from "../domain/page";
import { isReservedPageSlug } from "../domain/page-slugs";
import type { PageRepository, PageRevisionRepository } from "../domain/repositories";
import { PageNotFoundError, PageRequiredError, PageRevisionNotFoundError, PageSlugTakenError, SlugReservedError } from "../domain/site-settings-errors";
import type { PageRedirects } from "./ports/site-settings-ports";

/** Every page use case needs this permission (spec 08 §4, Pages). */
export const EDIT_PAGES = "sitePages" as const;

export type PageRowView = {
  id: string;
  kind: Page["props"]["kind"];
  slug: string;
  isRequired: boolean;
  status: Page["props"]["status"];
  title: { ar: string; en: string };
  contentUpdatedAt: string | null;
  hasUnpublishedChanges: boolean;
  updatedAt: string;
};

export type PageView = PageRowView & {
  titleAr: string;
  titleEn: string;
  bodyAr: PageBlock[];
  bodyEn: PageBlock[];
  /** What readers see now; null before the first publish. */
  published: { titleAr: string; titleEn: string; slug: string } | null;
  publishedAt: string | null;
  revisionsCount: number;
};

export type PageRevisionView = { id: string; action: PageRevisionAction; title: { ar: string; en: string }; slug: string; createdBy: string; createdAt: string };

const KIND_ORDER = ["editorial", "corrections", "privacy", "contact", "advertise", "credits", "custom"];

function rowView(page: Page): PageRowView {
  const p = page.props;
  return {
    id: p.id,
    kind: p.kind,
    slug: p.slug,
    isRequired: p.isRequired,
    status: p.status,
    title: { ar: p.content.titleAr, en: p.content.titleEn },
    contentUpdatedAt: p.contentUpdatedAt?.toISOString() ?? null,
    hasUnpublishedChanges: page.hasUnpublishedChanges,
    updatedAt: p.updatedAt.toISOString(),
  };
}

async function fullView(page: Page, revisions: PageRevisionRepository): Promise<PageView> {
  const p = page.props;
  const { total } = await revisions.listForPage(p.id, { page: 1, pageSize: 1 });
  return {
    ...rowView(page),
    titleAr: p.content.titleAr,
    titleEn: p.content.titleEn,
    bodyAr: p.content.bodyAr,
    bodyEn: p.content.bodyEn,
    published: p.published ? { titleAr: p.published.titleAr, titleEn: p.published.titleEn, slug: p.published.slug } : null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    revisionsCount: total,
  };
}

const revisionView = (revision: Awaited<ReturnType<PageRevisionRepository["find"]>> & object): PageRevisionView => ({
  id: revision.id,
  action: revision.action,
  title: { ar: revision.snapshot.titleAr, en: revision.snapshot.titleEn },
  slug: revision.snapshot.slug,
  createdBy: revision.createdBy,
  createdAt: revision.createdAt.toISOString(),
});

/** What pages share: loading a live page, the slug rules, revisions, refreshing and auditing. */
abstract class PageCommand {
  constructor(
    protected readonly pages: PageRepository,
    protected readonly revisions: PageRevisionRepository,
    protected readonly redirects: PageRedirects,
    protected readonly revalidator: PageRevalidator,
    protected readonly audit: AuditLog,
    protected readonly tx: TransactionRunner,
    protected readonly clock: ClockPort,
    protected readonly ids: IdGenerator,
  ) {}

  protected async livePage(id: string): Promise<Page> {
    const page = await this.pages.findById(id);
    if (!page || !page.isLive) throw new PageNotFoundError();
    return page;
  }

  /** Free among pages (deleted ones keep theirs), not a site route, not an old address that redirects (§2.7). */
  protected async assertSlugFree(slug: string, page?: Page): Promise<void> {
    if (isReservedPageSlug(slug)) throw new SlugReservedError();
    if (await this.pages.isSlugUsed(slug, page?.props.id)) throw new PageSlugTakenError();
    if (await this.redirects.isReserved(slug, page?.props.published?.slug)) throw new SlugReservedError();
  }

  protected async addRevision(page: Page, action: PageRevisionAction, actorId: string): Promise<void> {
    await this.revisions.append({ id: this.ids.newId(), pageId: page.props.id, action, snapshot: page.snapshot(), createdBy: actorId, createdAt: this.clock.now() });
  }

  protected async record(actor: Actor, action: string, page: Page, details: Record<string, unknown> = {}): Promise<void> {
    await this.audit.record({ actorId: actor.id, action, entityType: "page", entityId: page.props.id, details: { kind: page.props.kind, slug: page.props.slug, ...details } });
  }

  /** The page itself and every list that links to pages: footer, menu, sitemaps, llms.txt (§3.6). */
  protected refresh(page: Page): Promise<void> {
    return this.revalidator.revalidate([CACHE_TAGS.page(page.props.id), CACHE_TAGS.pages]);
  }

  protected view(page: Page): Promise<PageView> {
    return fullView(page, this.revisions);
  }
}

/** Built-in kinds first in their fixed order, then custom pages by Arabic title. */
export class ListPages {
  constructor(private readonly pages: PageRepository) {}

  async execute(actor: Actor): Promise<PageRowView[]> {
    requirePermission(actor, EDIT_PAGES);
    const pages = await this.pages.listLive();
    return pages
      .sort((a, b) => KIND_ORDER.indexOf(a.props.kind) - KIND_ORDER.indexOf(b.props.kind) || a.props.content.titleAr.localeCompare(b.props.content.titleAr, "ar"))
      .map(rowView);
  }
}

export class GetPage {
  constructor(
    private readonly pages: PageRepository,
    private readonly revisions: PageRevisionRepository,
  ) {}

  async execute(actor: Actor, id: string): Promise<PageView> {
    requirePermission(actor, EDIT_PAGES);
    const page = await this.pages.findById(id);
    if (!page || !page.isLive) throw new PageNotFoundError();
    return fullView(page, this.revisions);
  }
}

export type CreatePageInput = { titleAr: string; titleEn: string; slug: string };

/** A custom page, saved as a draft. */
export class CreatePage extends PageCommand {
  async execute(actor: Actor, input: CreatePageInput): Promise<PageView> {
    requirePermission(actor, EDIT_PAGES);
    const page = Page.createCustom({ id: this.ids.newId(), titleAr: input.titleAr.slice(0, PAGE_TITLE_MAX), titleEn: input.titleEn.slice(0, PAGE_TITLE_MAX), slug: input.slug, createdBy: actor.id, now: this.clock.now() });
    await this.tx.run(async () => {
      await this.assertSlugFree(page.props.slug);
      await this.pages.save(page);
      await this.record(actor, "page_created", page);
    });
    return this.view(page);
  }
}

export type UpdatePageDraftInput = { titleAr?: string; titleEn?: string; bodyAr?: PageBlock[]; bodyEn?: PageBlock[]; slug?: string };

/** Saves the working copy only; readers keep the published snapshot (§2.6). A slug change waits for the next publish. */
export class UpdatePageDraft extends PageCommand {
  async execute(actor: Actor, id: string, input: UpdatePageDraftInput): Promise<PageView> {
    requirePermission(actor, EDIT_PAGES);
    const page = await this.livePage(id);
    await this.tx.run(async () => {
      if (input.slug !== undefined && input.slug !== page.props.slug && input.slug !== page.props.published?.slug) await this.assertSlugFree(input.slug, page);
      page.updateDraft(input, actor.id, this.clock.now());
      await this.pages.save(page);
      await this.record(actor, "page_draft_saved", page, { fields: Object.keys(input) });
    });
    return this.view(page);
  }
}

/** Both languages complete → readers see the working copy; an old slug redirects to the new one. */
export class PublishPage extends PageCommand {
  async execute(actor: Actor, id: string): Promise<PageView> {
    requirePermission(actor, EDIT_PAGES);
    const page = await this.livePage(id);
    await this.tx.run(async () => {
      const { previousSlug } = page.publish(actor.id, this.clock.now());
      if (previousSlug) await this.redirects.add(previousSlug, page.props.slug, actor.id);
      await this.pages.save(page);
      await this.addRevision(page, "published", actor.id);
      await this.record(actor, "page_published", page, previousSlug ? { previousSlug } : {});
    });
    await this.refresh(page);
    return this.view(page);
  }
}

/** Readers get 404; never for the required pages (§2.8). */
export class UnpublishPage extends PageCommand {
  async execute(actor: Actor, id: string): Promise<PageView> {
    requirePermission(actor, EDIT_PAGES);
    const page = await this.livePage(id);
    await this.tx.run(async () => {
      const wasPublished = page.props.status === "published";
      page.unpublish(actor.id, this.clock.now());
      await this.pages.save(page);
      if (wasPublished) await this.addRevision(page, "unpublished", actor.id);
      await this.record(actor, "page_unpublished", page);
    });
    await this.refresh(page);
    return this.view(page);
  }
}

/** Custom pages only, soft: the slug stays reserved. Menu items pointing to it drop out of the menu. */
export class DeletePage extends PageCommand {
  async execute(actor: Actor, id: string): Promise<void> {
    requirePermission(actor, EDIT_PAGES);
    const page = await this.livePage(id);
    if (page.props.kind !== "custom") throw new PageRequiredError();
    await this.tx.run(async () => {
      page.delete(actor.id, this.clock.now());
      await this.pages.save(page);
      await this.record(actor, "page_deleted", page);
    });
    await this.refresh(page);
  }
}

export class ListPageRevisions {
  constructor(
    private readonly pages: PageRepository,
    private readonly revisions: PageRevisionRepository,
  ) {}

  async execute(actor: Actor, id: string, input: { page: number; pageSize: number }): Promise<{ items: PageRevisionView[]; meta: { page: number; pageSize: number; total: number } }> {
    requirePermission(actor, EDIT_PAGES);
    const page = await this.pages.findById(id);
    if (!page || !page.isLive) throw new PageNotFoundError();
    const { items, total } = await this.revisions.listForPage(id, input);
    return { items: items.map(revisionView), meta: { ...input, total } };
  }
}

/** A revision back into the working copy, and published again when the page is public: one action undoes a bad publish. */
export class RestorePageRevision extends PageCommand {
  async execute(actor: Actor, id: string, revisionId: string): Promise<PageView> {
    requirePermission(actor, EDIT_PAGES);
    const page = await this.livePage(id);
    const revision = await this.revisions.find(revisionId);
    if (!revision || revision.pageId !== page.props.id) throw new PageRevisionNotFoundError();
    await this.tx.run(async () => {
      if (page.props.kind === "custom" && revision.snapshot.slug !== page.props.slug && revision.snapshot.slug !== page.props.published?.slug) {
        await this.assertSlugFree(revision.snapshot.slug, page);
      }
      const { republished, previousSlug } = page.restoreRevision(revision.snapshot, actor.id, this.clock.now());
      if (previousSlug) await this.redirects.add(previousSlug, page.props.slug, actor.id);
      await this.pages.save(page);
      await this.addRevision(page, "restored", actor.id);
      await this.record(actor, "page_restored", page, { revisionId, republished });
    });
    await this.refresh(page);
    return this.view(page);
  }
}
