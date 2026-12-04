import { z } from "zod";
import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import {
  articleLanguageSchema,
  changeSlugRequestSchema,
  createArticleRequestSchema,
  listArticlesQuerySchema,
  lockRequestSchema,
  saveVersionRequestSchema,
  saveWorkingCopyRequestSchema,
  slugCheckQuerySchema,
  updateArticleSettingsRequestSchema,
} from "@/shared/contracts/articles.contract";
import type { ChangeSlug } from "../application/change-slug.use-case";
import type { CheckSlug } from "../application/check-slug.use-case";
import type { CreateArticle } from "../application/create-article.use-case";
import type { GetArticleForEditing } from "../application/get-article-for-editing.use-case";
import type { HoldEditLock } from "../application/hold-edit-lock.use-case";
import type { ListArticles } from "../application/list-articles.use-case";
import type { ReleaseEditLock } from "../application/release-edit-lock.use-case";
import type { SaveVersion } from "../application/save-version.use-case";
import type { SaveWorkingCopy } from "../application/save-working-copy.use-case";
import type { UpdateArticleSettings } from "../application/update-article-settings.use-case";

const NO_STORE = { "Cache-Control": "no-store" };
const idParams = z.object({ id: z.uuid() });
const translationParams = z.object({ id: z.uuid(), language: articleLanguageSchema });
type Ctx<T> = { params: Promise<T> };
type Resolver = () => ActorResolver;
const body = async (request: Request): Promise<unknown> => request.json().catch(() => ({}));
const query = (request: Request) => Object.fromEntries(new URL(request.url).searchParams);

/** GET /api/articles: the dashboard list (A-ART-10). */
export function createListArticlesHandler(getUseCase: () => ListArticles, actors: Resolver) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      const result = await getUseCase().execute(actor, listArticlesQuerySchema.parse(query(request)));
      return jsonOk(result.items, { meta: result.meta, headers: NO_STORE });
    });
  };
}

/** POST /api/articles: a new draft (F-J02). */
export function createCreateArticleHandler(getUseCase: () => CreateArticle, actors: Resolver) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      const view = await getUseCase().execute(actor, createArticleRequestSchema.parse(await body(request)));
      return jsonOk(view, { status: 201, headers: NO_STORE });
    }, request);
  };
}

/** GET /api/articles/{id}: the editor view. */
export function createGetArticleHandler(getUseCase: () => GetArticleForEditing, actors: Resolver) {
  return async function GET(request: Request, context: Ctx<{ id: string }>): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      const { id } = idParams.parse(await context.params);
      return jsonOk(await getUseCase().execute(actor, id), { headers: NO_STORE });
    });
  };
}

/** PATCH /api/articles/{id}: shared settings (spec 03 §2.4). */
export function createUpdateArticleSettingsHandler(getUseCase: () => UpdateArticleSettings, actors: Resolver) {
  return async function PATCH(request: Request, context: Ctx<{ id: string }>): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      const { id } = idParams.parse(await context.params);
      const view = await getUseCase().execute(actor, id, updateArticleSettingsRequestSchema.parse(await body(request)));
      return jsonOk(view, { headers: NO_STORE, meta: { warnings: view.warnings } });
    }, request);
  };
}

/** PUT /api/articles/{id}/slug (A-ART-07). */
export function createChangeSlugHandler(getUseCase: () => ChangeSlug, actors: Resolver) {
  return async function PUT(request: Request, context: Ctx<{ id: string }>): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      const { id } = idParams.parse(await context.params);
      const input = changeSlugRequestSchema.parse(await body(request));
      return jsonOk(await getUseCase().execute(actor, { id, ...input }), { headers: NO_STORE });
    }, request);
  };
}

/** GET /api/articles/slug-check: live check with a suggestion. */
export function createCheckSlugHandler(getUseCase: () => CheckSlug, actors: Resolver) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      return jsonOk(await getUseCase().execute(actor, slugCheckQuerySchema.parse(query(request))), { headers: NO_STORE });
    });
  };
}

/** PATCH /api/articles/{id}/translations/{language}: autosave of the working copy. */
export function createSaveWorkingCopyHandler(getUseCase: () => SaveWorkingCopy, actors: Resolver) {
  return async function PATCH(request: Request, context: Ctx<{ id: string; language: string }>): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      const { id, language } = translationParams.parse(await context.params);
      const { baseVersion, lockToken, ...patch } = saveWorkingCopyRequestSchema.parse(await body(request));
      const result = await getUseCase().execute(actor, { id, language, baseVersion, lockToken, patch });
      return jsonOk(result, { headers: NO_STORE });
    }, request);
  };
}

/** POST and DELETE /api/articles/{id}/translations/{language}/lock: the tab's edit lock. */
export function createEditLockHandlers(hold: () => HoldEditLock, release: () => ReleaseEditLock, actors: Resolver) {
  return {
    async POST(request: Request, context: Ctx<{ id: string; language: string }>): Promise<Response> {
      return handleRoute(async () => {
        const actor = await actors().resolve(request);
        const params = translationParams.parse(await context.params);
        const { lockToken } = lockRequestSchema.parse(await body(request));
        return jsonOk(await hold().execute(actor, { ...params, lockToken }), { headers: NO_STORE });
      }, request);
    },
    async DELETE(request: Request, context: Ctx<{ id: string; language: string }>): Promise<Response> {
      return handleRoute(async () => {
        const actor = await actors().resolve(request);
        const params = translationParams.parse(await context.params);
        const { lockToken } = lockRequestSchema.parse(await body(request));
        await release().execute(actor, { ...params, lockToken });
        return new Response(null, { status: 204, headers: NO_STORE });
      }, request);
    },
  };
}

/** POST /api/articles/{id}/translations/{language}/versions: the Save button (spec 03 §2.2). */
export function createSaveVersionHandler(getUseCase: () => SaveVersion, actors: Resolver) {
  return async function POST(request: Request, context: Ctx<{ id: string; language: string }>): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      const params = translationParams.parse(await context.params);
      const { note } = saveVersionRequestSchema.parse(await body(request));
      return jsonOk(await getUseCase().execute(actor, { ...params, note }), { status: 201, headers: NO_STORE });
    }, request);
  };
}
