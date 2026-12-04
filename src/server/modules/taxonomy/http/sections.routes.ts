import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import {
  createSectionRequestContract,
  moveAndDeleteSectionRequestContract,
  reorderSectionsRequestContract,
  slugCheckQueryContract,
  updateSectionRequestContract,
} from "@/shared/contracts/sections.contract";
import type { CheckSlug } from "../application/check-slug.use-case";
import type { CreateSection } from "../application/create-section.use-case";
import type { DeleteSection } from "../application/delete-section.use-case";
import type { GetSection } from "../application/get-section.use-case";
import type { ListSections } from "../application/list-sections.use-case";
import type { MoveArticlesAndDeleteSection } from "../application/move-articles-and-delete-section.use-case";
import type { ReorderSections } from "../application/reorder-sections.use-case";
import type { UpdateSection } from "../application/update-section.use-case";
import { NO_STORE, idParamSchema, queryOf, readJson, type IdRouteContext } from "./route-helpers";

type Resolver = () => ActorResolver;

/** GET /api/sections: live sections in menu order with article counts. */
export function createListSectionsHandler(getUseCase: () => ListSections, getResolver: Resolver) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      return jsonOk(await getUseCase().execute(actor), { headers: NO_STORE });
    });
  };
}

/** POST /api/sections: adds a section at the end of the menu order. */
export function createCreateSectionHandler(getUseCase: () => CreateSection, getResolver: Resolver) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const body = createSectionRequestContract.parse(await readJson(request));
      return jsonOk(await getUseCase().execute(actor, body), { status: 201, headers: NO_STORE });
    }, request);
  };
}

/** GET /api/sections/[id] */
export function createGetSectionHandler(getUseCase: () => GetSection, getResolver: Resolver) {
  return async function GET(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      return jsonOk(await getUseCase().execute(actor, id), { headers: NO_STORE });
    });
  };
}

/** PATCH /api/sections/[id]: changed fields only; a new slug redirects the old one. */
export function createUpdateSectionHandler(getUseCase: () => UpdateSection, getResolver: Resolver) {
  return async function PATCH(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      const body = updateSectionRequestContract.parse(await readJson(request));
      return jsonOk(await getUseCase().execute(actor, id, body), { headers: NO_STORE });
    }, request);
  };
}

/** PUT /api/sections/order: the full ordered list of live section ids. */
export function createReorderSectionsHandler(getUseCase: () => ReorderSections, getResolver: Resolver) {
  return async function PUT(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const body = reorderSectionsRequestContract.parse(await readJson(request));
      return jsonOk(await getUseCase().execute(actor, body), { headers: NO_STORE });
    }, request);
  };
}

/** DELETE /api/sections/[id]: 409 SECTION_HAS_ARTICLES with the counts in meta while articles use it. */
export function createDeleteSectionHandler(getUseCase: () => DeleteSection, getResolver: Resolver) {
  return async function DELETE(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      await getUseCase().execute(actor, id);
      return new Response(null, { status: 204, headers: NO_STORE });
    }, request);
  };
}

/** GET /api/slugs/check?kind=sections|tags&slug=…&excludeId=…: behind the slug field's live check. */
export function createCheckSlugHandler(getUseCase: () => CheckSlug, getResolver: Resolver) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const query = slugCheckQueryContract.parse(queryOf(request));
      return jsonOk(await getUseCase().execute(actor, query), { headers: NO_STORE });
    });
  };
}

/** POST /api/sections/[id]/move-and-delete: { toSectionId }; moves every article, deletes, redirects. */
export function createMoveAndDeleteSectionHandler(getUseCase: () => MoveArticlesAndDeleteSection, getResolver: Resolver) {
  return async function POST(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      const body = moveAndDeleteSectionRequestContract.parse(await readJson(request));
      return jsonOk(await getUseCase().execute(actor, id, body), { headers: NO_STORE });
    }, request);
  };
}
