import { z } from "zod";
import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";

export const NO_STORE = { "Cache-Control": "no-store" };
export type Resolver = () => ActorResolver;

/** Route params as Next.js passes them; every id is a uuid. */
export type FileContext = { params: Promise<{ id: string }> };
export type EventContext = { params: Promise<{ id: string; eventId: string }> };
export type QuestionContext = { params: Promise<{ id: string; questionId: string }> };

const fileParams = z.object({ id: z.uuid() });
const eventParams = z.object({ id: z.uuid(), eventId: z.uuid() });
const questionParams = z.object({ id: z.uuid(), questionId: z.uuid() });

export const parseFileParams = async (context: FileContext) => fileParams.parse(await context.params);
export const parseEventParams = async (context: EventContext) => eventParams.parse(await context.params);
export const parseQuestionParams = async (context: QuestionContext) => questionParams.parse(await context.params);

export async function readJson(request: Request): Promise<unknown> {
  return request.json().catch(() => ({}));
}

export function queryOf(request: Request): Record<string, string> {
  return Object.fromEntries(new URL(request.url).searchParams);
}

/** A JSON route that resolves the actor first. Writes pass `request` to `handleRoute` for the Origin check. */
export function actorRoute<Context>(
  getResolver: Resolver,
  run: (actor: Actor, request: Request, context: Context) => Promise<Response>,
  options: { write: boolean },
) {
  return async (request: Request, context: Context): Promise<Response> =>
    handleRoute(
      async () => run(await getResolver().resolve(request), request, context),
      options.write ? request : undefined,
    );
}

export const ok = (data: unknown, meta?: Record<string, unknown>, status = 200) => jsonOk(data, { status, headers: NO_STORE, ...(meta ? { meta } : {}) });

export const noContent = () => new Response(null, { status: 204, headers: NO_STORE });
