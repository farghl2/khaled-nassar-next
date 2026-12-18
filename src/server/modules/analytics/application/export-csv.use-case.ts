import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { CSV_COLUMNS, EXPORTABLE_REPORTS, type CsvColumn, type ExportableReport } from "@/shared/vocabulary/analytics";
import { UnknownReportError } from "../domain/analytics-errors";
import { resolveReportRequest } from "../domain/report-request";
import type { ContentQuery, GetArticleReport, GetCompare, GetContentTable, GetReaderActions } from "./content.use-cases";
import type { GetOverview } from "./overview.use-cases";
import type { GetBriefReport, GetPublishingActivity } from "./publishing.use-cases";
import type { ReportResult } from "./ports/report-ports";
import type { GetAiTraffic, GetCrawlerActivity, GetSearchReport } from "./search-realtime-ai.use-cases";
import type { GetAudience, GetSources, GetTraffic } from "./traffic-audience.use-cases";

export type ReportUseCases = {
  overview: GetOverview;
  traffic: GetTraffic;
  sources: GetSources;
  audience: GetAudience;
  content: GetContentTable;
  article: GetArticleReport;
  compare: GetCompare;
  brief: GetBriefReport;
  actions: GetReaderActions;
  publishing: GetPublishingActivity;
  search: GetSearchReport;
  aiTraffic: GetAiTraffic;
  crawlers: GetCrawlerActivity;
};

type Table = { columns: CsvColumn[]; rows: (string | number | boolean | null)[][] };

/** One CSV cell: quoted when it holds a comma, quote or line break; a leading = + - @ can't start a formula. */
export function csvCell(value: string | number | boolean | null): string {
  if (value === null) return "";
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** UTF-8 with a byte order mark so Excel opens Arabic correctly. */
export function toCsv(table: Table, language: "ar" | "en"): string {
  const lines = [table.columns.map((column) => csvCell(CSV_COLUMNS[column][language])), ...table.rows.map((row) => row.map(csvCell))];
  return `﻿${lines.map((line) => line.join(",")).join("\r\n")}\r\n`;
}

const isExportable = (report: string): report is ExportableReport => (EXPORTABLE_REPORTS as readonly string[]).includes(report);

/** Spec 11 §2.9: a report's table as CSV, for people with `export`. */
export class ExportReportCsv {
  constructor(private readonly reports: ReportUseCases) {}

  async execute(actor: Actor, report: string, query: ContentQuery, now: Date): Promise<{ filename: string; csv: string }> {
    requirePermission(actor, "export");
    if (!isExportable(report)) throw new UnknownReportError(report);
    const { period } = resolveReportRequest(query, now);
    const table = await this.table(actor, report, query);
    return { filename: `${report}-${period.from}-${period.to}.csv`, csv: toCsv(table, actor.dashboardLanguage) };
  }

  private async table(actor: Actor, report: ExportableReport, query: ContentQuery): Promise<Table> {
    const r = this.reports;
    const data = async <T>(result: Promise<ReportResult<T>>) => (await result).data;
    switch (report) {
      case "overview": {
        const overview = await data(r.overview.execute(actor, query));
        return { columns: ["date", "users", "views"], rows: (overview?.usersOverTime ?? []).map((day) => [day.bucket, day.users, day.views]) };
      }
      case "traffic": {
        const traffic = await data(r.traffic.execute(actor, query));
        return { columns: ["date", "users", "views"], rows: (traffic?.series ?? []).map((point) => [point.bucket, point.users, point.views]) };
      }
      case "sources": {
        const sources = await data(r.sources.execute(actor, query));
        return { columns: ["group", "users", "sessions"], rows: (sources?.groups ?? []).map((group) => [group.group, group.users, group.sessions]) };
      }
      case "audience": {
        const audience = await data(r.audience.execute(actor, query));
        return { columns: ["country", "users"], rows: (audience?.countries ?? []).map((country) => [country.key, country.users]) };
      }
      case "content": {
        const content = await data(r.content.execute(actor, { ...query, page: 1 }, { all: true }));
        return {
          columns: ["title", "language", "section", "type", "storyFile", "publishedAt", "views", "users", "engagementSeconds", "reached75", "shares", "whatsappJoins", "platformViews"],
          rows: (content?.rows ?? []).map((row) => [row.title, row.language, row.section, row.type, row.storyFile, row.publishedAt, row.views, row.users, row.engagementSeconds, row.reached75, row.shares, row.whatsappJoins, row.platformViews]),
        };
      }
      case "compare": {
        const compare = await data(r.compare.execute(actor, query));
        const rows = (kind: string, items: { label: string; views: number; articles: number }[]) => items.map((item) => [kind, item.label, item.views, item.articles]);
        return { columns: ["kind", "name", "views", "articles"], rows: compare ? [...rows("section", compare.sections), ...rows("type", compare.types), ...rows("story_file", compare.storyFiles)] : [] };
      }
      case "brief": {
        const brief = await data(r.brief.execute(actor, query));
        return { columns: ["date", "language", "views", "items"], rows: (brief?.briefs ?? []).map((item) => [item.briefDate, item.language, item.views, item.items]) };
      }
      case "actions": {
        const actions = await data(r.actions.execute(actor, query));
        return { columns: ["date", "whatsappJoins", "shares"], rows: (actions?.overTime ?? []).map((point) => [point.bucket, point.whatsappJoins, point.shares]) };
      }
      case "publishing": {
        const publishing = await data(r.publishing.execute(actor, query));
        return { columns: ["date", "type", "language", "count"], rows: (publishing?.perBucket ?? []).map((row) => [row.bucket, row.type, row.language, row.count]) };
      }
      case "search": {
        const search = await data(r.search.execute(actor, query));
        return { columns: ["kind", "term", "searches"], rows: search ? [...search.site.top.map((t) => ["site", t.term, t.searches]), ...search.site.noResults.map((t) => ["no_results", t.term, t.searches])] : [] };
      }
      case "ai-traffic": {
        const ai = await data(r.aiTraffic.execute(actor, query));
        return { columns: ["date", "assistant", "users"], rows: (ai?.overTime ?? []).map((point) => [point.bucket, point.assistant, point.users]) };
      }
      case "crawlers": {
        const crawlers = await data(r.crawlers.execute(actor, query));
        return { columns: ["bot", "group", "visits", "verified", "refused"], rows: (crawlers?.bots ?? []).map((bot) => [bot.bot, bot.group, bot.visits, bot.verified, bot.refused]) };
      }
    }
  }
}
