import { z } from "zod";
import { actorRoute, noContent, ok, readJson, type Resolver } from "@/server/platform/http/actor-route";
import { createReviewRequestContract, orderRequestContract, reviewDisplayRequestContract, updateReviewRequestContract, updateWorkRequestContract, workFieldsContract } from "@/shared/contracts/works.contract";
import type { CreateReview, DeleteReview, GetReview, ListReviews, ReorderReviews, SetReviewDisplay, UpdateReview } from "../application/reviews.use-cases";
import type { CreateWork, DeleteWork, GetWork, ListWorks, ReorderWorks, UpdateWork } from "../application/works.use-cases";

/** Staff routes of spec 10 §5 for works and reviews: a full session; writes check the Origin. */

export type IdContext = { params: Promise<{ id: string }> };
const idParams = z.object({ id: z.uuid() });
const idOf = async (context: IdContext) => idParams.parse(await context.params);
const read = { write: false } as const;
const write = { write: true } as const;

/** GET /api/works */
export function createListWorksHandler(getUseCase: () => ListWorks, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor) => ok(await getUseCase().execute(actor)), read);
}

/** POST /api/works */
export function createCreateWorkHandler(getUseCase: () => CreateWork, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor, request) => ok(await getUseCase().execute(actor, workFieldsContract.parse(await readJson(request))), undefined, 201), write);
}

/** GET /api/works/{id} */
export function createGetWorkHandler(getUseCase: () => GetWork, getResolver: Resolver) {
  return actorRoute<IdContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, await idOf(context))), read);
}

/** PATCH /api/works/{id} */
export function createUpdateWorkHandler(getUseCase: () => UpdateWork, getResolver: Resolver) {
  return actorRoute<IdContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = await idOf(context);
      return ok(await getUseCase().execute(actor, { id, ...updateWorkRequestContract.parse(await readJson(request)) }));
    },
    write,
  );
}

/** DELETE /api/works/{id}: says how many reviews lost their book link. */
export function createDeleteWorkHandler(getUseCase: () => DeleteWork, getResolver: Resolver) {
  return actorRoute<IdContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, await idOf(context))), write);
}

/** PUT /api/works/order */
export function createReorderWorksHandler(getUseCase: () => ReorderWorks, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      await getUseCase().execute(actor, orderRequestContract.parse(await readJson(request)));
      return noContent();
    },
    write,
  );
}

/** GET /api/reviews */
export function createListReviewsHandler(getUseCase: () => ListReviews, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor) => ok(await getUseCase().execute(actor)), read);
}

/** POST /api/reviews */
export function createCreateReviewHandler(getUseCase: () => CreateReview, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      const body = createReviewRequestContract.parse(await readJson(request));
      return ok(await getUseCase().execute(actor, { fields: body.fields, ...(body.isVisible !== undefined ? { isVisible: body.isVisible } : {}) }), undefined, 201);
    },
    write,
  );
}

/** GET /api/reviews/{id} */
export function createGetReviewHandler(getUseCase: () => GetReview, getResolver: Resolver) {
  return actorRoute<IdContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, await idOf(context))), read);
}

/** PATCH /api/reviews/{id} */
export function createUpdateReviewHandler(getUseCase: () => UpdateReview, getResolver: Resolver) {
  return actorRoute<IdContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = await idOf(context);
      return ok(await getUseCase().execute(actor, { id, fields: updateReviewRequestContract.parse(await readJson(request)).fields }));
    },
    write,
  );
}

/** PATCH /api/reviews/{id}/display: show, hide, pin (reviewsShow). */
export function createReviewDisplayHandler(getUseCase: () => SetReviewDisplay, getResolver: Resolver) {
  return actorRoute<IdContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = await idOf(context);
      const body = reviewDisplayRequestContract.parse(await readJson(request));
      return ok(await getUseCase().execute(actor, { id, ...(body.isVisible !== undefined ? { isVisible: body.isVisible } : {}), ...(body.isPinned !== undefined ? { isPinned: body.isPinned } : {}) }));
    },
    write,
  );
}

/** DELETE /api/reviews/{id} */
export function createDeleteReviewHandler(getUseCase: () => DeleteReview, getResolver: Resolver) {
  return actorRoute<IdContext>(
    getResolver,
    async (actor, _request, context) => {
      await getUseCase().execute(actor, await idOf(context));
      return noContent();
    },
    write,
  );
}

/** PUT /api/reviews/order */
export function createReorderReviewsHandler(getUseCase: () => ReorderReviews, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      await getUseCase().execute(actor, orderRequestContract.parse(await readJson(request)));
      return noContent();
    },
    write,
  );
}
