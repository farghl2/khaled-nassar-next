import { actorRoute, noContent, ok, queryOf, readJson, type Resolver } from "@/server/platform/http/actor-route";
import { leadStoryArticleOptionsQueryContract, leadStoryLanguageParamsContract, pinLeadStoryRequestContract } from "@/shared/contracts/lead-story.contract";
import type { GetLeadStoryPins } from "../application/get-lead-story-pins.use-case";
import type { PinLeadStory } from "../application/pin-lead-story.use-case";
import type { RemoveLeadStoryPin } from "../application/remove-lead-story-pin.use-case";
import type { SearchLeadStoryArticles } from "../application/search-lead-story-articles.use-case";

/** Lead story pin API (spec 06 §5). Every route needs a full session and `siteNav`; writes check the Origin. */

export type LeadStoryLanguageContext = { params: Promise<{ language: string }> };

const languageOf = async (context: LeadStoryLanguageContext) => leadStoryLanguageParamsContract.parse(await context.params).language;

/** GET /api/settings/lead-stories: each language's pin, with its article and whether it is in effect. */
export function createGetLeadStoryPinsHandler(getUseCase: () => GetLeadStoryPins, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor) => ok(await getUseCase().execute(actor)), { write: false });
}

/** PUT /api/settings/lead-stories/{language}: pin an article until a time, or until removed (`pinnedUntil: null`). */
export function createPinLeadStoryHandler(getUseCase: () => PinLeadStory, getResolver: Resolver) {
  return actorRoute<LeadStoryLanguageContext>(
    getResolver,
    async (actor, request, context) => {
      const language = await languageOf(context);
      const body = pinLeadStoryRequestContract.parse(await readJson(request));
      const pinnedUntil = body.pinnedUntil === null ? null : new Date(body.pinnedUntil);
      return ok(await getUseCase().execute(actor, { language, articleId: body.articleId, pinnedUntil }));
    },
    { write: true },
  );
}

/** DELETE /api/settings/lead-stories/{language}: the home page shows the newest article again. */
export function createRemoveLeadStoryPinHandler(getUseCase: () => RemoveLeadStoryPin, getResolver: Resolver) {
  return actorRoute<LeadStoryLanguageContext>(
    getResolver,
    async (actor, _request, context) => {
      await getUseCase().execute(actor, await languageOf(context));
      return noContent();
    },
    { write: true },
  );
}

/** GET /api/settings/lead-stories/article-options: published articles in the language to pin. */
export function createLeadStoryArticleOptionsHandler(getUseCase: () => SearchLeadStoryArticles, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      const query = leadStoryArticleOptionsQueryContract.parse(queryOf(request));
      return ok(await getUseCase().execute(actor, { language: query.language, q: query.q, ...(query.articleId ? { articleId: query.articleId } : {}) }));
    },
    { write: false },
  );
}
