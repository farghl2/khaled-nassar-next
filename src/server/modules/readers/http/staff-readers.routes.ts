import { z } from "zod";
import { actorRoute, noContent, ok, queryOf, readJson, type Resolver } from "@/server/platform/http/actor-route";
import {
  bulkContactMessagesRequestContract,
  deleteReaderDataRequestContract,
  findReaderDataQueryContract,
  listContactMessagesQueryContract,
  updateContactMessageRequestContract,
} from "@/shared/contracts/readers.contract";
import type {
  BulkUpdateContactMessages,
  DeleteContactMessage,
  GetContactMessage,
  ListContactMessages,
  UpdateContactMessage,
} from "../application/contact-messages.use-cases";
import type { GetInboxCounts } from "../application/inbox-counts";
import type { DeleteReaderData, FindReaderData } from "../application/reader-data.use-cases";

/** Staff routes of spec 09 §5: a full session; writes check the Origin. */

export type ContactMessageContext = { params: Promise<{ id: string }> };
const idParams = z.object({ id: z.uuid() });

/** GET /api/inbox/counts */
export function createInboxCountsHandler(getUseCase: () => GetInboxCounts, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor) => ok(await getUseCase().execute(actor)), { write: false });
}

/** GET /api/contact-messages */
export function createListContactMessagesHandler(getUseCase: () => ListContactMessages, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      const query = listContactMessagesQueryContract.parse(queryOf(request));
      const result = await getUseCase().execute(actor, {
        page: query.page,
        pageSize: query.pageSize,
        ...(query.status ? { status: query.status } : {}),
        ...(query.type ? { type: query.type } : {}),
        ...(query.spam !== undefined ? { spam: query.spam } : {}),
        ...(query.q ? { q: query.q } : {}),
      });
      return ok(result.items, result.meta);
    },
    { write: false },
  );
}

/** GET /api/contact-messages/{id} */
export function createGetContactMessageHandler(getUseCase: () => GetContactMessage, getResolver: Resolver) {
  return actorRoute<ContactMessageContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, idParams.parse(await context.params))), { write: false });
}

/** PATCH /api/contact-messages/{id} */
export function createUpdateContactMessageHandler(getUseCase: () => UpdateContactMessage, getResolver: Resolver) {
  return actorRoute<ContactMessageContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = idParams.parse(await context.params);
      const body = updateContactMessageRequestContract.parse(await readJson(request));
      return ok(await getUseCase().execute(actor, { id, ...(body.status ? { status: body.status } : {}), ...(body.replied !== undefined ? { replied: body.replied } : {}) }));
    },
    { write: true },
  );
}

/** DELETE /api/contact-messages/{id} */
export function createDeleteContactMessageHandler(getUseCase: () => DeleteContactMessage, getResolver: Resolver) {
  return actorRoute<ContactMessageContext>(
    getResolver,
    async (actor, _request, context) => {
      await getUseCase().execute(actor, idParams.parse(await context.params));
      return noContent();
    },
    { write: true },
  );
}

/** POST /api/contact-messages/bulk */
export function createBulkContactMessagesHandler(getUseCase: () => BulkUpdateContactMessages, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor, request) => ok(await getUseCase().execute(actor, bulkContactMessagesRequestContract.parse(await readJson(request)))), { write: true });
}

/** GET /api/reader-data?q=…&requestId=… (owner only) */
export function createFindReaderDataHandler(getUseCase: () => FindReaderData, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      const query = findReaderDataQueryContract.parse(queryOf(request));
      return ok(await getUseCase().execute(actor, { q: query.q, ...(query.requestId ? { requestId: query.requestId } : {}) }));
    },
    { write: false },
  );
}

/** POST /api/reader-data/delete (owner only) */
export function createDeleteReaderDataHandler(getUseCase: () => DeleteReaderData, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      const body = deleteReaderDataRequestContract.parse(await readJson(request));
      return ok(await getUseCase().execute(actor, { items: body.items, ...(body.requestId ? { requestId: body.requestId } : {}) }));
    },
    { write: true },
  );
}
