import { z } from "zod";
import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import {
  listSettingsHistoryQueryContract,
  saveSettingsRequestContract,
  settingsKeyFromPath,
  settingsValueContracts,
} from "@/shared/contracts/site-settings.contract";
import type { GetSettingsHistoryEntry, ListSettingsHistory, RestoreSettingsChange } from "../application/history.use-cases";
import type { GetSettingsGroup, ListSettingsGroups, SaveSettingsGroup } from "../application/settings.use-cases";
import type { ListLeadStories } from "../application/lead-stories.use-case";
import type { GetSiteStatus } from "../application/site-status.use-case";
import type { GetSitemapStatus, SubmitSitemaps } from "../application/seo.use-cases";
import type { CheckAiCrawlerAccess, GetAiCrawlerCheck } from "../application/ai-crawlers.use-cases";
import type { SettingsGroupView } from "../application/settings-views";
import { SettingsGroupNotFoundError } from "../domain/site-settings-errors";

/** Site settings API (spec 08 §5). Every route needs a full session; writes check the Origin. */

type Resolver = () => ActorResolver;
export type KeyContext = { params: Promise<{ key: string }> };
export type EntryContext = { params: Promise<{ id: string }> };

const NO_STORE = { "Cache-Control": "no-store" };
const ok = (data: unknown, meta?: Record<string, unknown>) => jsonOk(data, { headers: NO_STORE, ...(meta ? { meta } : {}) });
const withWarnings = (view: SettingsGroupView) => ok(view, { warnings: view.warnings });

const keyParams = z.object({ key: z.string().min(1).max(40) });
const entryParams = z.object({ id: z.uuid() });
const readJson = (request: Request): Promise<unknown> => request.json().catch(() => ({}));
const queryOf = (request: Request) => Object.fromEntries(new URL(request.url).searchParams);

function actorRoute<Context>(getResolver: Resolver, run: (actor: Actor, request: Request, context: Context) => Promise<Response>, options: { write: boolean }) {
  return async (request: Request, context: Context): Promise<Response> =>
    handleRoute(async () => run(await getResolver().resolve(request), request, context), options.write ? request : undefined);
}

/** The group key from the URL, as stored; unknown keys answer 404 before the body is read. */
async function groupKey(context: KeyContext): Promise<keyof typeof settingsValueContracts> {
  const key = settingsKeyFromPath(keyParams.parse(await context.params).key);
  if (!Object.hasOwn(settingsValueContracts, key)) throw new SettingsGroupNotFoundError();
  return key as keyof typeof settingsValueContracts;
}

/** GET /api/settings: the hub. */
export function createListSettingsGroupsHandler(getUseCase: () => ListSettingsGroups, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor) => ok(await getUseCase().execute(actor)), { write: false });
}

/** GET /api/settings/{key} */
export function createGetSettingsGroupHandler(getUseCase: () => GetSettingsGroup, getResolver: Resolver) {
  return actorRoute<KeyContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, await groupKey(context))), { write: false });
}

/** PUT /api/settings/{key}: the whole value with the version it was loaded at. */
export function createSaveSettingsGroupHandler(getUseCase: () => SaveSettingsGroup, getResolver: Resolver) {
  return actorRoute<KeyContext>(
    getResolver,
    async (actor, request, context) => {
      const key = await groupKey(context);
      const body = saveSettingsRequestContract.parse(await readJson(request));
      const value = settingsValueContracts[key].parse(body.value);
      return withWarnings(
        await getUseCase().execute(actor, { key, value, version: body.version, ...(body.confirmation !== undefined ? { confirmation: body.confirmation } : {}) }),
      );
    },
    { write: true },
  );
}

/** GET /api/settings/history */
export function createListSettingsHistoryHandler(getUseCase: () => ListSettingsHistory, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      const query = listSettingsHistoryQueryContract.parse(queryOf(request));
      const result = await getUseCase().execute(actor, { page: query.page, pageSize: query.pageSize, ...(query.key ? { key: query.key } : {}) });
      return ok(result.items, result.meta);
    },
    { write: false },
  );
}

/** GET /api/settings/history/{id} */
export function createGetSettingsHistoryEntryHandler(getUseCase: () => GetSettingsHistoryEntry, getResolver: Resolver) {
  return actorRoute<EntryContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, entryParams.parse(await context.params).id)), {
    write: false,
  });
}

/** POST /api/settings/history/{id}/restore */
export function createRestoreSettingsChangeHandler(getUseCase: () => RestoreSettingsChange, getResolver: Resolver) {
  return actorRoute<EntryContext>(
    getResolver,
    async (actor, _request, context) => {
      const view = await getUseCase().execute(actor, entryParams.parse(await context.params).id);
      return ok(view, { warnings: view.warnings, alreadyLikeThis: view.alreadyLikeThis });
    },
    { write: true },
  );
}

/** GET /api/site-status: the dashboard banner. */
export function createGetSiteStatusHandler(getUseCase: () => GetSiteStatus, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor) => ok(await getUseCase().execute(actor)), { write: false });
}

/** GET /api/settings/lead-stories: the pinned lead story per language, for the Navigation screen. */
export function createListLeadStoriesHandler(getUseCase: () => ListLeadStories, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor) => ok(await getUseCase().execute(actor)), { write: false });
}

/** POST /api/settings/seo/submit-sitemaps: "Submit again" (spec 08 §2.11); answers 202 at once. */
export function createSubmitSitemapsHandler(getUseCase: () => SubmitSitemaps, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor) => jsonOk(await getUseCase().execute(actor), { status: 202, headers: NO_STORE }), { write: true });
}

/** GET /api/settings/seo/sitemap-status: the last submission's result per target. */
export function createGetSitemapStatusHandler(getUseCase: () => GetSitemapStatus, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor) => ok(await getUseCase().execute(actor)), { write: false });
}

/** GET /api/settings/ai-crawlers/check: the last check, shown when the screen opens. */
export function createGetAiCrawlerCheckHandler(getUseCase: () => GetAiCrawlerCheck, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor) => ok(await getUseCase().execute(actor)), { write: false });
}

/** POST /api/settings/ai-crawlers/check: fetches the Arabic home as each allowed answer bot (spec 08 §2.13). */
export function createCheckAiCrawlerAccessHandler(getUseCase: () => CheckAiCrawlerAccess, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor) => ok(await getUseCase().execute(actor)), { write: true });
}
