import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { daysBefore, kuwaitDay } from "../domain/kuwait-day";
import { daysBetween, resolveReportRequest, type ReportQuery } from "../domain/report-request";
import type { AnalyticsLanguage } from "./ports/analytics-ports";
import type { ReportResult } from "./ports/report-ports";
import { dimension, ga, metric, platformLanguage, platformSource, readGa4, type ReportDeps } from "./report-kit";

export type Publishing = {
  bucketSize: "day" | "week" | "month";
  perBucket: { bucket: string; type: string; language: AnalyticsLanguage; count: number }[];
  briefDays: { language: AnalyticsLanguage; published: number; days: number }[];
  /** Average hours from the first language to the second, for articles published in both. */
  translationHours: number | null;
  corrections: { month: string; count: number }[];
};

/** The Monday of the ISO week of a day, as the week's bucket. */
function weekOf(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return daysBefore(day, (date.getUTCDay() + 6) % 7);
}

/** A-STATS-14: the platform's own publishing numbers (no Google). */
export class GetPublishingActivity {
  constructor(private readonly deps: ReportDeps) {}

  async execute(actor: Actor, query: ReportQuery): Promise<ReportResult<Publishing>> {
    requirePermission(actor, "analytics");
    const request = resolveReportRequest(query, this.deps.clock.now());
    const language = platformLanguage(request);
    const { period } = request;
    const [articles, briefs, corrections] = await Promise.all([this.deps.content.publishedIn(period, language), this.deps.content.briefsIn(period, language), this.deps.content.correctionsPerMonth(period, language)]);
    const bucketSize = request.granularity === "month" ? "month" : request.granularity === "week" ? "week" : "day";
    const bucketOf = (instant: string) => {
      const day = kuwaitDay(new Date(instant));
      return bucketSize === "month" ? day.slice(0, 7) : bucketSize === "week" ? weekOf(day) : day;
    };
    const counted = new Map<string, number>();
    for (const article of articles) {
      const key = `${bucketOf(article.firstPublishedAt)}|${article.type ?? "news"}|${article.language}`;
      counted.set(key, (counted.get(key) ?? 0) + 1);
    }
    const both = await this.deps.content.byIds([...new Set(articles.map((article) => article.articleId))]);
    const gaps: number[] = [];
    for (const articleId of new Set(both.map((fact) => fact.articleId))) {
      const times = both.filter((fact) => fact.articleId === articleId).map((fact) => Date.parse(fact.firstPublishedAt)).sort((a, b) => a - b);
      if (times.length === 2) gaps.push((times[1]! - times[0]!) / 3_600_000);
    }
    const days = daysBetween(period);
    const languages: AnalyticsLanguage[] = language ? [language] : ["ar", "en"];
    return {
      data: {
        bucketSize,
        perBucket: [...counted].map(([key, count]) => {
          const [bucket, type, lang] = key.split("|") as [string, string, AnalyticsLanguage];
          return { bucket, type, language: lang, count };
        }).sort((a, b) => a.bucket.localeCompare(b.bucket) || a.type.localeCompare(b.type) || a.language.localeCompare(b.language)),
        briefDays: languages.map((lang) => ({ language: lang, published: new Set(briefs.filter((brief) => brief.language === lang && brief.publishedAt).map((brief) => brief.briefDate)).size, days })),
        translationHours: gaps.length > 0 ? Math.round((gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length) * 10) / 10 : null,
        corrections,
      },
      sources: [platformSource(this.deps)],
    };
  }
}

export type BriefReport = {
  briefs: { language: AnalyticsLanguage; briefDate: string; views: number | null; items: number }[];
  itemClicks: { briefDate: string; position: number; headline: string | null; clicks: number }[];
};

const BRIEF_PATH = /^\/(ar|en)\/brief\/(\d{4}-\d{2}-\d{2})\/?$/;

/** A-STATS-09: views of each daily brief and which of its lines readers opened. */
export class GetBriefReport {
  constructor(private readonly deps: ReportDeps) {}

  async execute(actor: Actor, query: ReportQuery): Promise<ReportResult<BriefReport>> {
    requirePermission(actor, "analytics");
    const request = resolveReportRequest(query, this.deps.clock.now());
    const { period } = request;
    const requests = [
      ga(request, period, ["pagePath"], ["screenPageViews"], { filters: [{ field: "pagePath", value: "/brief/", match: "contains" }], limit: 2_000 }),
      ga(request, period, ["customEvent:brief_date", "customEvent:item_position"], ["eventCount"], { filters: [{ field: "eventName", value: "brief_item_click" }], limit: 2_000 }),
    ];
    const [google, briefs] = await Promise.all([readGa4(this.deps, "brief", request, requests), this.deps.content.briefsIn(period, platformLanguage(request))]);
    const views = new Map<string, number>();
    for (const row of google.data?.[0] ?? []) {
      const match = BRIEF_PATH.exec(dimension(row));
      if (match) views.set(`${match[1]}|${match[2]}`, (views.get(`${match[1]}|${match[2]}`) ?? 0) + metric(row));
    }
    const headline = (briefDate: string, position: number) => briefs.find((brief) => brief.briefDate === briefDate)?.items.find((item) => item.position === position)?.headline ?? null;
    return {
      data: {
        briefs: briefs
          .filter((brief) => brief.publishedAt)
          .map((brief) => ({ language: brief.language, briefDate: brief.briefDate, views: google.data ? (views.get(`${brief.language}|${brief.briefDate}`) ?? 0) : null, items: brief.items.length }))
          .sort((a, b) => b.briefDate.localeCompare(a.briefDate)),
        itemClicks: (google.data?.[1] ?? [])
          .map((row) => ({ briefDate: dimension(row, 0), position: Number(dimension(row, 1)), headline: headline(dimension(row, 0), Number(dimension(row, 1))), clicks: metric(row) }))
          .sort((a, b) => b.briefDate.localeCompare(a.briefDate) || a.position - b.position),
      },
      sources: [google.source, platformSource(this.deps)],
    };
  }
}
