import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import {
  createTagRequestContract,
  listTagsQueryContract,
  mergeTagsRequestContract,
  suggestTagsQueryContract,
  updateTagRequestContract,
} from "@/shared/contracts/tags.contract";
import type { CreateTag } from "../application/create-tag.use-case";
import type { DeleteTag } from "../application/delete-tag.use-case";
import type { MergeTags } from "../application/merge-tags.use-case";
import type { GetTag } from "../application/get-tag.use-case";
import type { ListTags } from "../application/list-tags.use-case";
import type { SuggestTags } from "../application/suggest-tags.use-case";
import type { UpdateTag } from "../application/update-tag.use-case";
import { NO_STORE, idParamSchema, queryOf, readJson, type IdRouteContext } from "./route-helpers";

type Resolver = () => ActorResolver;

/** GET /api/tags: live tags, filtered, sorted and paged, with article counts. */
export function createListTagsHandler(getUseCase: () => ListTags, getResolver: Resolver) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const query = listTagsQueryContract.parse(queryOf(request));
      const result = await getUseCase().execute(actor, query);
      return jsonOk(result.items, { meta: result.meta, headers: NO_STORE });
    });
  };
}

/** GET /api/tags/suggestions?q=…&limit=8&excludeIds=a,b: existing tags while typing. */
export function createSuggestTagsHandler(getUseCase: () => SuggestTags, getResolver: Resolver) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const query = suggestTagsQueryContract.parse(queryOf(request));
      return jsonOk(await getUseCase().execute(actor, query), { headers: NO_STORE });
    });
  };
}

/** POST /api/tags: taxonomy or draft; 409 TAG_NAME_TAKEN carries meta.existingTag. */
export function createCreateTagHandler(getUseCase: () => CreateTag, getResolver: Resolver) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const body = createTagRequestContract.parse(await readJson(request));
      return jsonOk(await getUseCase().execute(actor, body), { status: 201, headers: NO_STORE });
    }, request);
  };
}

/** GET /api/tags/[id] */
export function createGetTagHandler(getUseCase: () => GetTag, getResolver: Resolver) {
  return async function GET(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      return jsonOk(await getUseCase().execute(actor, id), { headers: NO_STORE });
    });
  };
}

/** PATCH /api/tags/[id]: taxonomy; a new slug redirects the old one. */
export function createUpdateTagHandler(getUseCase: () => UpdateTag, getResolver: Resolver) {
  return async function PATCH(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      const body = updateTagRequestContract.parse(await readJson(request));
      return jsonOk(await getUseCase().execute(actor, id, body), { headers: NO_STORE });
    }, request);
  };
}

/** DELETE /api/tags/[id]: removes the tag from every article; answers with how many. */
export function createDeleteTagHandler(getUseCase: () => DeleteTag, getResolver: Resolver) {
  return async function DELETE(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      return jsonOk(await getUseCase().execute(actor, id), { headers: NO_STORE });
    }, request);
  };
}

/** POST /api/tags/merge: { mergeTagId, keepTagId }; can't be undone. */
export function createMergeTagsHandler(getUseCase: () => MergeTags, getResolver: Resolver) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const body = mergeTagsRequestContract.parse(await readJson(request));
      return jsonOk(await getUseCase().execute(actor, body), { headers: NO_STORE });
    }, request);
  };
}
