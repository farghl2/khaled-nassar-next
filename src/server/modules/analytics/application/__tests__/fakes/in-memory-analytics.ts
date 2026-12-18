import type { CrawlerIpSource, CrawlerPolicyView } from "../../../domain/crawler-visit";
import type {
  AiCrawlerPolicySource,
  AnalyticsLanguage,
  ArticleViewCounter,
  CachedEntry,
  CrawlerIpRangeSource,
  CrawlerVisit,
  CrawlerVisits,
  PublishedArticles,
  ReportCache,
} from "../../ports/analytics-ports";

export class InMemoryArticleViewCounter implements ArticleViewCounter {
  rows = new Map<string, number>();

  async add(articleId: string, language: AnalyticsLanguage, day: string): Promise<void> {
    const key = `${articleId}|${language}|${day}`;
    this.rows.set(key, (this.rows.get(key) ?? 0) + 1);
  }

  private entries() {
    return [...this.rows].map(([key, views]) => {
      const [articleId, language, day] = key.split("|") as [string, AnalyticsLanguage, string];
      return { articleId, language, day, views };
    });
  }

  async totals(articleIds: readonly string[], fromDay: string, toDay: string): Promise<Map<string, number>> {
    const totals = new Map<string, number>();
    for (const row of this.entries()) {
      if (!articleIds.includes(row.articleId) || row.day < fromDay || row.day > toDay) continue;
      totals.set(row.articleId, (totals.get(row.articleId) ?? 0) + row.views);
    }
    return totals;
  }

  async top(language: AnalyticsLanguage, fromDay: string, toDay: string, limit: number) {
    const totals = new Map<string, number>();
    for (const row of this.entries()) {
      if (row.language !== language || row.day < fromDay || row.day > toDay) continue;
      totals.set(row.articleId, (totals.get(row.articleId) ?? 0) + row.views);
    }
    return [...totals].map(([articleId, views]) => ({ articleId, views })).sort((a, b) => b.views - a.views || a.articleId.localeCompare(b.articleId)).slice(0, limit);
  }

  async total(language: AnalyticsLanguage | null, fromDay: string, toDay: string): Promise<number> {
    return this.entries()
      .filter((row) => (language === null || row.language === language) && row.day >= fromDay && row.day <= toDay)
      .reduce((sum, row) => sum + row.views, 0);
  }

  async perLanguage(articleId: string, fromDay: string, toDay: string) {
    const totals = new Map<AnalyticsLanguage, number>();
    for (const row of this.entries()) if (row.articleId === articleId && row.day >= fromDay && row.day <= toDay) totals.set(row.language, (totals.get(row.language) ?? 0) + row.views);
    return [...totals].map(([language, views]) => ({ language, views }));
  }
}

export class InMemoryPublishedArticles implements PublishedArticles {
  constructor(public published = new Set<string>()) {}

  async isPublished(articleId: string, language: AnalyticsLanguage): Promise<boolean> {
    return this.published.has(`${articleId}|${language}`);
  }
}

export class InMemoryCrawlerVisits implements CrawlerVisits {
  rows: (CrawlerVisit & { visits: number })[] = [];

  async add(visit: CrawlerVisit): Promise<void> {
    const same = this.rows.find((row) => row.bot === visit.bot && row.day === visit.day && row.path === visit.path && row.verified === visit.verified && row.refused === visit.refused);
    if (same) same.visits += 1;
    else this.rows.push({ ...visit, visits: 1 });
  }

  async deleteBefore(day: string): Promise<number> {
    const before = this.rows.length;
    this.rows = this.rows.filter((row) => row.day >= day);
    return before - this.rows.length;
  }
}

export class InMemoryReportCache implements ReportCache {
  rows = new Map<string, CachedEntry & { report: string }>();

  async get(key: string): Promise<CachedEntry | null> {
    const row = this.rows.get(key);
    return row ? { payload: row.payload, fetchedAt: row.fetchedAt } : null;
  }

  async put(key: string, report: string, payload: unknown, fetchedAt: Date): Promise<void> {
    this.rows.set(key, { report, payload: structuredClone(payload), fetchedAt });
  }

  async deleteOlderThan(cutoff: Date, keep: readonly string[]): Promise<number> {
    let deleted = 0;
    for (const [key, row] of this.rows) {
      if (row.fetchedAt < cutoff && !keep.includes(row.report)) {
        this.rows.delete(key);
        deleted += 1;
      }
    }
    return deleted;
  }
}

/** Answers per company; a company without an answer fails. */
export class ScriptedCrawlerIpRangeSource implements CrawlerIpRangeSource {
  constructor(public answers: Partial<Record<CrawlerIpSource, string[]>> = {}) {}

  async fetch(source: CrawlerIpSource): Promise<string[]> {
    const answer = this.answers[source];
    if (!answer) throw new Error(`unreachable: ${source}`);
    return answer;
  }
}

export class FixedCrawlerPolicy implements AiCrawlerPolicySource {
  constructor(public value: CrawlerPolicyView = { bots: {}, extraRules: [] }) {}

  async policy(): Promise<CrawlerPolicyView> {
    return this.value;
  }
}
