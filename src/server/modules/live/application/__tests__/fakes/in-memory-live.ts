import { HomePin, type Language } from "../../../domain/home-pin";
import type { HomePinRepository } from "../../../domain/home-pin-repository";
import type { LeadStoryArticleCard, PublishedArticles } from "../../ports/live-ports";

/** A copy, so a use case that throws after changing a pin doesn't change what is "stored". */
const copy = (pin: HomePin) => new HomePin({ ...pin.props });

export class InMemoryHomePinRepository implements HomePinRepository {
  rows = new Map<Language, HomePin>();

  async current(language: Language) {
    const found = this.rows.get(language);
    return found ? copy(found) : null;
  }
  async set(pin: HomePin) {
    this.rows.set(pin.props.language, copy(pin));
  }
  async remove(language: Language) {
    const found = this.rows.get(language);
    this.rows.delete(language);
    return found ?? null;
  }
}

type FakeArticle = LeadStoryArticleCard & { languages: Language[] };

/** Published articles; `add` in order of publishing, so the last added is the newest. */
export class FakePublishedArticles implements PublishedArticles {
  rows: FakeArticle[] = [];

  add(id: string, languages: Language[], publishedAt = new Date("2026-12-12T09:00:00Z")) {
    this.rows.push({ articleId: id, slug: `article-${id}`, title: `Title ${id}`, publishedAt, languages });
  }

  /** As unpublishing or archiving: the article is no longer published in that language. */
  unpublish(id: string, language: Language) {
    const row = this.rows.find((candidate) => candidate.articleId === id);
    if (row) row.languages = row.languages.filter((candidate) => candidate !== language);
  }

  private card(row: FakeArticle): LeadStoryArticleCard {
    return { articleId: row.articleId, slug: row.slug, title: row.title, publishedAt: row.publishedAt };
  }

  async cardsByIds(input: { ids: readonly string[]; language: Language }) {
    return input.ids.flatMap((id) => {
      const row = this.rows.find((candidate) => candidate.articleId === id);
      return row?.languages.includes(input.language) ? [this.card(row)] : [];
    });
  }
  async search(input: { language: Language; q: string; limit: number }) {
    return [...this.rows]
      .reverse()
      .filter((row) => row.languages.includes(input.language) && row.title.toLowerCase().includes(input.q.toLowerCase()))
      .slice(0, input.limit)
      .map((row) => this.card(row));
  }
}
