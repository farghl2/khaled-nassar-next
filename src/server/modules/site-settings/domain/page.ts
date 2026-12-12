import { isSlug } from "@/shared/vocabulary/slug";
import { PageBlockNotAllowedError, PageIncompleteError, PageRequiredError, PageSlugInvalidError } from "./site-settings-errors";

/** Policy and info pages (A-SITE-05, spec 08 §3.3). Built-in kinds exist once each with a fixed slug. */
export const PAGE_KINDS = ["editorial", "corrections", "privacy", "contact", "advertise", "credits", "custom"] as const;
export type PageKind = (typeof PAGE_KINDS)[number];
export type BuiltInPageKind = Exclude<PageKind, "custom">;
export type PageStatus = "draft" | "published" | "unpublished";
export type PageRevisionAction = "published" | "unpublished" | "restored";

/** Fixed URLs of the built-in kinds (§2.7): `/{lang}/{slug}`. The corrections log itself is /{lang}/corrections. */
export const BUILT_IN_PAGE_SLUGS: Record<BuiltInPageKind, string> = {
  editorial: "editorial-policy",
  corrections: "corrections-policy",
  privacy: "privacy",
  contact: "contact",
  advertise: "advertise",
  credits: "photo-credits",
};

/** Never deleted, never unpublished once published (§2.8): structured data and the law link to them. */
export const REQUIRED_PAGE_KINDS: readonly PageKind[] = ["editorial", "corrections", "privacy"];

/** Blocks a page body may hold (§2.9): spec 03's block format, a smaller allow-list. */
export const PAGE_BLOCK_TYPES = ["paragraph", "heading", "list", "quote"] as const;
/** Text inside a block: inline runs, so bold, italic and links survive without markup (spec 03 §2.1). */
export type PageInlineRun = { text: string; marks?: ("bold" | "italic")[]; link?: string };
type RichText = PageInlineRun[];
export type PageBlock =
  | { type: "paragraph"; content: RichText }
  | { type: "heading"; level: 2 | 3; content: RichText }
  | { type: "list"; ordered: boolean; items: RichText[] }
  | { type: "quote"; content: RichText; cite?: string };

export const PAGE_TITLE_MAX = 120;

/** Titles and bodies in both languages: the working copy, a published snapshot or a revision. */
export type PageContent = { titleAr: string; titleEn: string; bodyAr: PageBlock[]; bodyEn: PageBlock[] };
/** What readers see, with the slug it was published under (a later slug change waits for the next publish). */
export type PublishedPage = PageContent & { slug: string };

export type PageProps = {
  id: string;
  kind: PageKind;
  slug: string;
  isRequired: boolean;
  status: PageStatus;
  content: PageContent;
  published: PublishedPage | null;
  publishedAt: Date | null;
  contentUpdatedAt: Date | null;
  deletedAt: Date | null;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

const EMPTY_CONTENT: PageContent = { titleAr: "", titleEn: "", bodyAr: [], bodyEn: [] };

/** A link must be https, mailto or a site path (§3.3). */
export function isPageLink(url: string): boolean {
  return /^https:\/\//i.test(url) || /^mailto:/i.test(url) || (url.startsWith("/") && !url.startsWith("//"));
}

function runsOf(block: PageBlock) {
  return block.type === "list" ? block.items.flat() : block.content;
}

/** Only allowed block types, and links only to allowed places. */
export function assertPageBlocks(field: "bodyAr" | "bodyEn", blocks: readonly { type: string }[]): void {
  for (const block of blocks) {
    if (!(PAGE_BLOCK_TYPES as readonly string[]).includes(block.type)) throw new PageBlockNotAllowedError(field, block.type);
    for (const run of runsOf(block as PageBlock)) {
      if (run.link !== undefined && !isPageLink(run.link)) throw new PageBlockNotAllowedError(field, "link");
    }
  }
}

const hasText = (blocks: readonly PageBlock[]) => blocks.some((block) => runsOf(block).some((run) => run.text.trim() !== ""));

/** Fields missing before a page can be published: both titles and both bodies (§2.8 A). */
export function missingForPublish(content: PageContent): string[] {
  const missing: string[] = [];
  if (content.titleAr.trim() === "") missing.push("titleAr");
  if (content.titleEn.trim() === "") missing.push("titleEn");
  if (!hasText(content.bodyAr)) missing.push("bodyAr");
  if (!hasText(content.bodyEn)) missing.push("bodyEn");
  return missing;
}

const sameContent = (a: PageContent, b: PageContent) =>
  a.titleAr === b.titleAr && a.titleEn === b.titleEn && JSON.stringify(a.bodyAr) === JSON.stringify(b.bodyAr) && JSON.stringify(a.bodyEn) === JSON.stringify(b.bodyEn);

const contentOf = (snapshot: PageContent): PageContent => ({ titleAr: snapshot.titleAr, titleEn: snapshot.titleEn, bodyAr: snapshot.bodyAr, bodyEn: snapshot.bodyEn });

export class Page {
  private constructor(public props: PageProps) {}

  static restore(props: PageProps): Page {
    return new Page(props);
  }

  /** A new custom page, a draft (CreatePage). */
  static createCustom(input: { id: string; titleAr: string; titleEn: string; slug: string; createdBy: string; now: Date }): Page {
    if (!isSlug(input.slug)) throw new PageSlugInvalidError();
    return new Page({
      id: input.id,
      kind: "custom",
      slug: input.slug,
      isRequired: false,
      status: "draft",
      content: { ...EMPTY_CONTENT, titleAr: input.titleAr.trim(), titleEn: input.titleEn.trim() },
      published: null,
      publishedAt: null,
      contentUpdatedAt: null,
      deletedAt: null,
      createdBy: input.createdBy,
      updatedBy: input.createdBy,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  /** A built-in page as the deploy seeds it: a draft with headings to fill (spec 08 §6). */
  static seedBuiltIn(input: { id: string; kind: BuiltInPageKind; content: PageContent; now: Date }): Page {
    return new Page({
      id: input.id,
      kind: input.kind,
      slug: BUILT_IN_PAGE_SLUGS[input.kind],
      isRequired: REQUIRED_PAGE_KINDS.includes(input.kind),
      status: "draft",
      content: input.content,
      published: null,
      publishedAt: null,
      contentUpdatedAt: null,
      deletedAt: null,
      createdBy: null,
      updatedBy: null,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  get isLive(): boolean {
    return this.props.deletedAt === null;
  }

  get isPublic(): boolean {
    return this.isLive && this.props.status === "published" && this.props.published !== null;
  }

  /** The working copy differs from what readers see (or was never published). */
  get hasUnpublishedChanges(): boolean {
    const published = this.props.published;
    if (!published) return true;
    return !sameContent(this.props.content, published) || published.slug !== this.props.slug;
  }

  /** Saves the working copy only; readers keep seeing the published snapshot (§2.6). */
  updateDraft(changes: Partial<PageContent> & { slug?: string }, actorId: string, now: Date): void {
    if (changes.bodyAr) assertPageBlocks("bodyAr", changes.bodyAr);
    if (changes.bodyEn) assertPageBlocks("bodyEn", changes.bodyEn);
    if (changes.slug !== undefined && changes.slug !== this.props.slug) {
      if (this.props.kind !== "custom") throw new PageSlugInvalidError();
      if (!isSlug(changes.slug)) throw new PageSlugInvalidError();
      this.props.slug = changes.slug;
    }
    const { slug: _slug, ...content } = changes;
    this.props.content = { ...this.props.content, ...content };
    this.touch(actorId, now);
  }

  /**
   * Copies the working copy to the published snapshot. Returns the slug readers used before, when the
   * slug changed (the caller adds the redirect). `contentUpdatedAt` moves only when the content changed.
   */
  publish(actorId: string, now: Date): { previousSlug: string | null } {
    const missing = missingForPublish(this.props.content);
    if (missing.length > 0) throw new PageIncompleteError(missing);
    const before = this.props.published;
    if (!before || !sameContent(before, this.props.content)) this.props.contentUpdatedAt = now;
    this.props.published = { ...contentOf(this.props.content), slug: this.props.slug };
    this.props.status = "published";
    this.props.publishedAt = now;
    this.touch(actorId, now);
    return { previousSlug: before && before.slug !== this.props.slug ? before.slug : null };
  }

  /** Readers get 404; the snapshot is kept for history. Required pages refuse (§2.8). */
  unpublish(actorId: string, now: Date): void {
    if (this.props.isRequired) throw new PageRequiredError();
    if (this.props.status !== "published") return;
    this.props.status = "unpublished";
    this.touch(actorId, now);
  }

  /** Soft delete, custom pages only; the slug stays reserved. */
  delete(actorId: string, now: Date): void {
    if (this.props.kind !== "custom" || this.props.isRequired) throw new PageRequiredError();
    this.props.deletedAt = now;
    this.touch(actorId, now);
  }

  /** A revision back into the working copy; published again at once if the page is public (§3.3). */
  restoreRevision(snapshot: PublishedPage, actorId: string, now: Date): { republished: boolean; previousSlug: string | null } {
    this.props.content = contentOf(snapshot);
    if (this.props.kind === "custom") this.props.slug = snapshot.slug;
    this.touch(actorId, now);
    if (this.props.status !== "published") return { republished: false, previousSlug: null };
    return { republished: true, ...this.publish(actorId, now) };
  }

  /** The snapshot a revision keeps. */
  snapshot(): PublishedPage {
    return { ...contentOf(this.props.content), slug: this.props.slug };
  }

  private touch(actorId: string, now: Date): void {
    this.props.updatedBy = actorId;
    this.props.updatedAt = now;
  }
}

export type PageRevision = { id: string; pageId: string; action: PageRevisionAction; snapshot: PublishedPage; createdBy: string; createdAt: Date };
