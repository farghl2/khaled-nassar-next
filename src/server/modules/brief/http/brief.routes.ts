import { actorRoute, noContent, ok, queryOf, readJson, type Resolver } from "@/server/platform/http/actor-route";
import {
  briefArticleOptionsQueryContract,
  createBriefRequestContract,
  listBriefsQueryContract,
  publishBriefRequestContract,
  saveBriefRequestContract,
  scheduleBriefRequestContract,
} from "@/shared/contracts/brief.contract";
import type { CancelBriefSchedule, PublishBrief, ScheduleBrief, UnpublishBrief } from "../application/brief-publishing.use-cases";
import type { CreateBrief } from "../application/create-brief.use-case";
import type { DeleteBrief } from "../application/delete-brief.use-case";
import type { GetBrief } from "../application/get-brief.use-case";
import type { ListBriefs } from "../application/list-briefs.use-case";
import type { SaveBrief } from "../application/save-brief.use-case";
import type { SearchBriefArticles } from "../application/search-brief-articles.use-case";
import { type BriefContext, parseBriefParams } from "./route-helpers";

/** Daily brief API (spec 06 §5 "Brief"). Every route needs a full session and `brief`; writes check the Origin. */

/** GET /api/briefs */
export function createListBriefsHandler(getUseCase: () => ListBriefs, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      const result = await getUseCase().execute(actor, listBriefsQueryContract.parse(queryOf(request)));
      return ok(result.items, result.meta);
    },
    { write: false },
  );
}

/** POST /api/briefs: the brief of a language and day (today by default), as an empty draft. */
export function createCreateBriefHandler(getUseCase: () => CreateBrief, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor, request) => ok(await getUseCase().execute(actor, createBriefRequestContract.parse(await readJson(request))), undefined, 201), {
    write: true,
  });
}

/** GET /api/briefs/article-options: "Link an article" search with the prefill. */
export function createBriefArticleOptionsHandler(getUseCase: () => SearchBriefArticles, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor, request) => ok(await getUseCase().execute(actor, briefArticleOptionsQueryContract.parse(queryOf(request)))), {
    write: false,
  });
}

/** GET /api/briefs/[id] */
export function createGetBriefHandler(getUseCase: () => GetBrief, getResolver: Resolver) {
  return actorRoute<BriefContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, (await parseBriefParams(context)).id)), {
    write: false,
  });
}

/** PATCH /api/briefs/[id]: the item list and the audio, from the loaded version. */
export function createSaveBriefHandler(getUseCase: () => SaveBrief, getResolver: Resolver) {
  return actorRoute<BriefContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = await parseBriefParams(context);
      return ok(await getUseCase().execute(actor, id, saveBriefRequestContract.parse(await readJson(request))));
    },
    { write: true },
  );
}

/** DELETE /api/briefs/[id]: drafts and scheduled briefs not yet out. */
export function createDeleteBriefHandler(getUseCase: () => DeleteBrief, getResolver: Resolver) {
  return actorRoute<BriefContext>(
    getResolver,
    async (actor, _request, context) => {
      await getUseCase().execute(actor, (await parseBriefParams(context)).id);
      return noContent();
    },
    { write: true },
  );
}

/** POST /api/briefs/[id]/schedule: with the short breaking checklist. */
export function createScheduleBriefHandler(getUseCase: () => ScheduleBrief, getResolver: Resolver) {
  return actorRoute<BriefContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = await parseBriefParams(context);
      return ok(await getUseCase().execute(actor, id, scheduleBriefRequestContract.parse(await readJson(request))));
    },
    { write: true },
  );
}

/** POST /api/briefs/[id]/publish: with the short breaking checklist. */
export function createPublishBriefHandler(getUseCase: () => PublishBrief, getResolver: Resolver) {
  return actorRoute<BriefContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = await parseBriefParams(context);
      return ok(await getUseCase().execute(actor, id, publishBriefRequestContract.parse(await readJson(request))));
    },
    { write: true },
  );
}

/** POST /api/briefs/[id]/cancel-schedule and /unpublish: no body. */
export function createBriefStatusHandler(getUseCase: () => CancelBriefSchedule | UnpublishBrief, getResolver: Resolver) {
  return actorRoute<BriefContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, (await parseBriefParams(context)).id)), {
    write: true,
  });
}
