import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type {
  AiTrafficReportDto,
  AnalyticsHomeCardDto,
  ArticleReportDto,
  AudienceReportDto,
  BriefReportDto,
  CompareReportDto,
  ContentQueryDto,
  ContentReportDto,
  CrawlerReportDto,
  OverviewReportDto,
  PublishingReportDto,
  ReaderActionsReportDto,
  RealtimeReportDto,
  ReportQueryDto,
  SearchReportDto,
  SourcesReportDto,
  TrafficReportDto,
} from "@/shared/contracts/analytics.contract";

/** Each report's path under /api/analytics and the shape it answers (spec 11 §5). */
export type ReportShapes = {
  overview: OverviewReportDto;
  traffic: TrafficReportDto;
  sources: SourcesReportDto;
  audience: AudienceReportDto;
  content: ContentReportDto;
  compare: CompareReportDto;
  brief: BriefReportDto;
  actions: ReaderActionsReportDto;
  publishing: PublishingReportDto;
  search: SearchReportDto;
  "ai-traffic": AiTrafficReportDto;
  crawlers: CrawlerReportDto;
};
export type ReportName = keyof ReportShapes;

/** A report may wait up to 20 s for Google, then read the database: longer than the client's usual timeout. */
const REPORT_TIMEOUT_MS = 45_000;

/** Only the parts that are set, so the URL and the cache key stay short. */
export function queryParams(query: ContentQueryDto): Record<string, string | number> {
  return Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined && value !== null && value !== "")) as Record<string, string | number>;
}

export const analyticsService = {
  async report<Name extends ReportName>(report: Name, query: ReportQueryDto | ContentQueryDto): Promise<ReportShapes[Name]> {
    const response = await httpClient.get<ApiResponse<ReportShapes[Name]>>(API_ENDPOINTS.analytics.report(report), { params: queryParams(query), timeout: REPORT_TIMEOUT_MS });
    return response.data.data;
  },

  async article(articleId: string, query: ReportQueryDto): Promise<ArticleReportDto> {
    const response = await httpClient.get<ApiResponse<ArticleReportDto>>(API_ENDPOINTS.analytics.article(articleId), { params: queryParams(query), timeout: REPORT_TIMEOUT_MS });
    return response.data.data;
  },

  async realtime(language: string): Promise<RealtimeReportDto> {
    const response = await httpClient.get<ApiResponse<RealtimeReportDto>>(API_ENDPOINTS.analytics.realtime, { params: { language } });
    return response.data.data;
  },

  async homeCard(): Promise<AnalyticsHomeCardDto> {
    const response = await httpClient.get<ApiResponse<AnalyticsHomeCardDto>>(API_ENDPOINTS.analytics.homeCard);
    return response.data.data;
  },

  /** The CSV download link: a plain link, so the browser saves the file with the server's name. */
  csvHref(report: string, query: ContentQueryDto): string {
    const params = new URLSearchParams(Object.entries(queryParams(query)).map(([key, value]) => [key, String(value)]));
    return `/api${API_ENDPOINTS.analytics.export(report)}?${params.toString()}`;
  },
};
