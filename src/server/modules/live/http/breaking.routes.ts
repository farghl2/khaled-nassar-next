import { jsonOk } from "@/server/platform/http/api-responses";
import { actorRoute, ok, queryOf, readJson, type Resolver } from "@/server/platform/http/actor-route";
import { handleRoute } from "@/server/platform/http/handle-route";
import {
  breakingArticleOptionsQueryContract,
  breakingParamsContract,
  changeBreakingRequestContract,
  currentBreakingQueryContract,
  listBreakingQueryContract,
  publicBreakingQueryContract,
  showBreakingRequestContract,
} from "@/shared/contracts/breaking.contract";
import type { ChangeBreaking } from "../application/change-breaking.use-case";
import type { GetCurrentBreaking } from "../application/get-current-breaking.use-case";
import type { GetPublicBreaking } from "../application/get-public-breaking.use-case";
import type { HideBreaking } from "../application/hide-breaking.use-case";
import type { ListBreakingHistory } from "../application/list-breaking-history.use-case";
import type { SearchBreakingArticles } from "../application/search-breaking-articles.use-case";
import type { ShowBreaking } from "../application/show-breaking.use-case";

/** Breaking banner API (spec 06 §5). Dashboard routes need a full session and `breaking` (reading the current one: or `publish`); writes check the Origin. */

export type BreakingContext = { params: Promise<{ id: string }> };

const idOf = async (context: BreakingContext) => breakingParamsContract.parse(await context.params).id;

/**
 * The public banner is read by every page view, so the CDN keeps it 15 seconds and may serve it 45 more while
 * it refreshes (spec 06 §2.3): about one function call per 15 seconds per region, whatever the traffic.
 */
export const PUBLIC_BREAKING_CACHE = "public, s-maxage=15, stale-while-revalidate=45";

/** GET /api/breaking/current?language=ar: the banner on now in that language, or null. */
export function createGetCurrentBreakingHandler(getUseCase: () => GetCurrentBreaking, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => ok(await getUseCase().execute(actor, currentBreakingQueryContract.parse(queryOf(request)).language)),
    { write: false },
  );
}

/** GET /api/breaking: every banner, newest first. */
export function createListBreakingHandler(getUseCase: () => ListBreakingHistory, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      const result = await getUseCase().execute(actor, listBreakingQueryContract.parse(queryOf(request)));
      return ok(result.items, result.meta);
    },
    { write: false },
  );
}

/** POST /api/breaking: "Show banner"; 409 BREAKING_ACTIVE with `meta.current` unless `replaceCurrent`. */
export function createShowBreakingHandler(getUseCase: () => ShowBreaking, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      const body = showBreakingRequestContract.parse(await readJson(request));
      const view = await getUseCase().execute(actor, {
        language: body.language,
        ...(body.articleId ? { articleId: body.articleId } : {}),
        ...(body.liveCoverageId ? { liveCoverageId: body.liveCoverageId } : {}),
        ...(body.durationHours !== undefined ? { durationHours: body.durationHours } : {}),
        ...(body.endsAt ? { endsAt: new Date(body.endsAt) } : {}),
        ...(body.replaceCurrent !== undefined ? { replaceCurrent: body.replaceCurrent } : {}),
      });
      return ok(view, undefined, 201);
    },
    { write: true },
  );
}

/** PATCH /api/breaking/{id}: a new end, or a live coverage to point to (or `null`). */
export function createChangeBreakingHandler(getUseCase: () => ChangeBreaking, getResolver: Resolver) {
  return actorRoute<BreakingContext>(
    getResolver,
    async (actor, request, context) => {
      const id = await idOf(context);
      const body = changeBreakingRequestContract.parse(await readJson(request));
      const view = await getUseCase().execute(actor, id, {
        ...(body.durationHours !== undefined ? { durationHours: body.durationHours } : {}),
        ...(body.endsAt ? { endsAt: new Date(body.endsAt) } : {}),
        ...(body.liveCoverageId !== undefined ? { liveCoverageId: body.liveCoverageId } : {}),
      });
      return ok(view);
    },
    { write: true },
  );
}

/** POST /api/breaking/{id}/hide: "Hide now". */
export function createHideBreakingHandler(getUseCase: () => HideBreaking, getResolver: Resolver) {
  return actorRoute<BreakingContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, await idOf(context))), { write: true });
}

/** GET /api/breaking/article-options?language=ar&q=: breaking articles published in the language. */
export function createBreakingArticleOptionsHandler(getUseCase: () => SearchBreakingArticles, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => ok(await getUseCase().execute(actor, breakingArticleOptionsQueryContract.parse(queryOf(request)))),
    { write: false },
  );
}

/** GET /api/public/breaking?language=ar: no session; `{ data: banner | null }`, cached by the CDN (spec 06 §5). */
export function createPublicBreakingHandler(getUseCase: () => GetPublicBreaking) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const { language } = publicBreakingQueryContract.parse(queryOf(request));
      return jsonOk(await getUseCase().execute({ language }), { headers: { "Cache-Control": PUBLIC_BREAKING_CACHE } });
    });
  };
}
