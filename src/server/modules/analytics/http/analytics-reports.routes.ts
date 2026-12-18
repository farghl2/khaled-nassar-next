import { z } from "zod";
import type { Actor } from "@/server/platform/permissions/actor";
import { actorRoute, noContent, ok, queryOf, readJson, type Resolver } from "@/server/platform/http/actor-route";
import {
  contentQueryContract,
  realtimeQueryContract,
  reportQueryContract,
  saveFollowerCountsRequestContract,
  updateFollowerCountRequestContract,
} from "@/shared/contracts/analytics.contract";
import type { ContentQuery, GetArticleReport, GetContentTable } from "../application/content.use-cases";
import type { ExportReportCsv } from "../application/export-csv.use-case";
import type { DeleteFollowerCount, GetFollowerCount, ListFollowerCounts, SaveFollowerCounts, UpdateFollowerCount } from "../application/followers.use-cases";
import type { GetAnalyticsHomeCard } from "../application/overview.use-cases";
import type { GetRealtime } from "../application/search-realtime-ai.use-cases";
import type { ReportQuery } from "../domain/report-request";

/** Spec 11 §5: dashboard routes need a full session; the use cases check `analytics`, `export` or `followers`. */

type ReportUseCase = { execute(actor: Actor, query: ReportQuery): Promise<unknown> };
const idParams = z.object({ id: z.uuid() });
const reportParams = z.object({ report: z.string().max(40) });
export type IdContext = { params: Promise<{ id: string }> };
export type ArticleContext = { params: Promise<{ articleId: string }> };
export type ReportContext = { params: Promise<{ report: string }> };

const reportQuery = (request: Request): ReportQuery => reportQueryContract.parse(queryOf(request));
const contentQuery = (request: Request): ContentQuery => contentQueryContract.parse(queryOf(request));

/** GET /api/analytics/{overview|traffic|sources|…}: the report of the query's period. */
export function createReportHandler(getUseCase: () => ReportUseCase, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor, request) => ok(await getUseCase().execute(actor, reportQuery(request))), { write: false });
}

/** GET /api/analytics/content */
export function createContentReportHandler(getUseCase: () => GetContentTable, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      const result = await getUseCase().execute(actor, contentQuery(request));
      const meta = result.data ? { pagination: { page: result.data.page, pageSize: result.data.pageSize, total: result.data.total, totalPages: Math.max(1, Math.ceil(result.data.total / result.data.pageSize)) } } : undefined;
      return ok(result, meta);
    },
    { write: false },
  );
}

/** GET /api/analytics/content/{articleId} */
export function createArticleReportHandler(getUseCase: () => GetArticleReport, getResolver: Resolver) {
  return actorRoute<ArticleContext>(
    getResolver,
    async (actor, request, context) => {
      const { articleId } = z.object({ articleId: z.uuid() }).parse(await context.params);
      return ok(await getUseCase().execute(actor, articleId, reportQuery(request)));
    },
    { write: false },
  );
}

/** GET /api/analytics/realtime */
export function createRealtimeHandler(getUseCase: () => GetRealtime, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor, request) => ok(await getUseCase().execute(actor, realtimeQueryContract.parse(queryOf(request)).language)), { write: false });
}

/** GET /api/analytics/home-card */
export function createHomeCardHandler(getUseCase: () => GetAnalyticsHomeCard, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor) => ok(await getUseCase().execute(actor)), { write: false });
}

/** GET /api/analytics/export/{report} (spec 11 §2.9; a path of its own so it never meets the static report routes): UTF-8 with BOM, downloaded as a file. */
export function createExportCsvHandler(getUseCase: () => ExportReportCsv, getResolver: Resolver, now: () => Date = () => new Date()) {
  return actorRoute<ReportContext>(
    getResolver,
    async (actor, request, context) => {
      const { report } = reportParams.parse(await context.params);
      const { filename, csv } = await getUseCase().execute(actor, report, contentQuery(request), now());
      return new Response(csv, { status: 200, headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
    },
    { write: false },
  );
}

/** GET /api/analytics/followers */
export function createListFollowersHandler(getUseCase: () => ListFollowerCounts, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor, request) => ok(await getUseCase().execute(actor, reportQuery(request))), { write: false });
}

/** POST /api/analytics/followers */
export function createSaveFollowersHandler(getUseCase: () => SaveFollowerCounts, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor, request) => ok(await getUseCase().execute(actor, saveFollowerCountsRequestContract.parse(await readJson(request))), undefined, 201), { write: true });
}

/** GET /api/analytics/followers/{id} */
export function createGetFollowerHandler(getUseCase: () => GetFollowerCount, getResolver: Resolver) {
  return actorRoute<IdContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, idParams.parse(await context.params))), { write: false });
}

/** PATCH /api/analytics/followers/{id} */
export function createUpdateFollowerHandler(getUseCase: () => UpdateFollowerCount, getResolver: Resolver) {
  return actorRoute<IdContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = idParams.parse(await context.params);
      const { followers } = updateFollowerCountRequestContract.parse(await readJson(request));
      return ok(await getUseCase().execute(actor, { id, followers }));
    },
    { write: true },
  );
}

/** DELETE /api/analytics/followers/{id} */
export function createDeleteFollowerHandler(getUseCase: () => DeleteFollowerCount, getResolver: Resolver) {
  return actorRoute<IdContext>(
    getResolver,
    async (actor, _request, context) => {
      await getUseCase().execute(actor, idParams.parse(await context.params));
      return noContent();
    },
    { write: true },
  );
}
