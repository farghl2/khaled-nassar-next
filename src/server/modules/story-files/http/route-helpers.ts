import { z } from "zod";

export { actorRoute, noContent, NO_STORE, ok, queryOf, readJson, type Resolver } from "@/server/platform/http/actor-route";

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
