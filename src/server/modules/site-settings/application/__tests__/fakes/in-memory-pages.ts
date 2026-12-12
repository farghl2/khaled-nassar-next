import { Page, type PageKind, type PageRevision } from "../../../domain/page";
import type { PageRepository, PageRevisionRepository } from "../../../domain/repositories";
import type { PageRedirects } from "../../ports/site-settings-ports";

const copy = (page: Page) => Page.restore(structuredClone(page.props));

export class InMemoryPages implements PageRepository {
  rows = new Map<string, Page>();

  async findById(id: string) {
    const page = this.rows.get(id);
    return page ? copy(page) : null;
  }

  async listLive() {
    return [...this.rows.values()].filter((page) => page.isLive).map(copy);
  }

  async findLiveByKind(kind: PageKind) {
    const page = [...this.rows.values()].find((candidate) => candidate.isLive && candidate.props.kind === kind);
    return page ? copy(page) : null;
  }

  async findPublicBySlug(slug: string) {
    const page = [...this.rows.values()].find((candidate) => candidate.props.published?.slug === slug && candidate.isPublic);
    return page ? copy(page) : null;
  }

  async isSlugUsed(slug: string, exceptId?: string) {
    return [...this.rows.values()].some((page) => page.props.id !== exceptId && (page.props.slug === slug || page.props.published?.slug === slug));
  }

  async save(page: Page) {
    this.rows.set(page.props.id, copy(page));
  }
}

export class InMemoryPageRevisions implements PageRevisionRepository {
  entries: PageRevision[] = [];

  async append(revision: PageRevision) {
    this.entries.push(structuredClone(revision));
  }

  async find(id: string) {
    const entry = this.entries.find((candidate) => candidate.id === id);
    return entry ? structuredClone(entry) : null;
  }

  private newestFirst(entries: PageRevision[]) {
    return entries.map((entry, index) => ({ entry, index })).sort((a, b) => b.entry.createdAt.getTime() - a.entry.createdAt.getTime() || b.index - a.index).map(({ entry }) => entry);
  }

  async listForPage(pageId: string, input: { page: number; pageSize: number }) {
    const all = this.newestFirst(this.entries.filter((entry) => entry.pageId === pageId));
    return { items: all.slice((input.page - 1) * input.pageSize, input.page * input.pageSize), total: all.length };
  }

  async latest(limit: number) {
    return this.newestFirst(this.entries).slice(0, limit);
  }

  async count() {
    return this.entries.length;
  }
}

/** Redirects as two lists: reserved slugs (slug → the slug they point to) and the redirects added. */
export class FakePageRedirects implements PageRedirects {
  reserved = new Map<string, string>();
  added: { oldSlug: string; newSlug: string }[] = [];

  async isReserved(slug: string, currentSlug?: string) {
    const target = this.reserved.get(slug);
    return target !== undefined && target !== currentSlug;
  }

  async add(oldSlug: string, newSlug: string) {
    this.added.push({ oldSlug, newSlug });
    this.reserved.set(oldSlug, newSlug);
  }
}
