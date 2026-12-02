import { z } from "zod";
import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { articleLanguageSchema } from "@/shared/contracts/articles.contract";
import { checklistQuestionSchema, publishRequestSchema } from "@/shared/contracts/public-articles.contract";
import type { CancelSchedule } from "../application/cancel-schedule.use-case";
import type { CreatePreviewLink } from "../application/create-preview-link.use-case";
import type { ListPreviewLinks } from "../application/list-preview-links.use-case";
import type { RejectTranslation } from "../application/reject-translation.use-case";
import type { ReplaceChecklistQuestions } from "../application/replace-checklist-questions.use-case";
import type { RevokePreviewLink } from "../application/revoke-preview-link.use-case";
import type { ScheduleTranslation } from "../application/schedule-translation.use-case";
import type { SubmitForReview } from "../application/submit-for-review.use-case";
import type { WithdrawFromReview } from "../application/withdraw-from-review.use-case";

const NO_STORE = { "Cache-Control": "no-store" };
const translationParams = z.object({ id: z.uuid(), language: articleLanguageSchema });
const linkParams = translationParams.extend({ linkId: z.uuid() });
type Ctx = { params: Promise<Record<string, string>> };
type Resolver = () => ActorResolver;
const body = async (request: Request): Promise<unknown> => request.json().catch(() => ({}));

function route<P extends z.ZodType, R>(method: "read" | "write", params: P, actors: Resolver, run: (actor: Actor, params: z.infer<P>, body: unknown) => Promise<R>, status = 200) {
  return async function handler(request: Request, context: Ctx): Promise<Response> {
    return handleRoute(
      async () => {
        const actor = await actors().resolve(request);
        const result = await run(actor, params.parse(await context.params), method === "write" ? await body(request) : undefined);
        return result === undefined ? new Response(null, { status: 204, headers: NO_STORE }) : jsonOk(result, { status, headers: NO_STORE });
      },
      method === "write" ? request : undefined,
    );
  };
}

export const scheduleRequestSchema = publishRequestSchema.extend({ publishAt: z.iso.datetime({ offset: true }) });
export const rejectRequestSchema = z.object({ reason: z.string().max(500) });
export const replaceChecklistRequestSchema = z.object({ questions: z.array(checklistQuestionSchema).min(1).max(30) });

export const createSubmitHandler = (getUseCase: () => SubmitForReview, actors: Resolver) =>
  route("write", translationParams, actors, (actor, p) => getUseCase().execute(actor, p));

export const createWithdrawHandler = (getUseCase: () => WithdrawFromReview, actors: Resolver) =>
  route("write", translationParams, actors, (actor, p) => getUseCase().execute(actor, p));

export const createRejectHandler = (getUseCase: () => RejectTranslation, actors: Resolver) =>
  route("write", translationParams, actors, (actor, p, raw) => getUseCase().execute(actor, { ...p, ...rejectRequestSchema.parse(raw) }));

export const createScheduleHandler = (getUseCase: () => ScheduleTranslation, actors: Resolver) =>
  route("write", translationParams, actors, (actor, p, raw) => {
    const input = scheduleRequestSchema.parse(raw);
    return getUseCase().execute(actor, { ...p, checklist: input.checklist, confirmRisky: input.confirmRisky, publishAt: new Date(input.publishAt) });
  });

export const createCancelScheduleHandler = (getUseCase: () => CancelSchedule, actors: Resolver) =>
  route("write", translationParams, actors, (actor, p) => getUseCase().execute(actor, p));

export const createPreviewLinkHandlers = (create: () => CreatePreviewLink, list: () => ListPreviewLinks, actors: Resolver) => ({
  POST: route("write", translationParams, actors, (actor, p) => create().execute(actor, p), 201),
  GET: route("read", translationParams, actors, (actor, p) => list().execute(actor, p)),
});

export const createRevokePreviewLinkHandler = (getUseCase: () => RevokePreviewLink, actors: Resolver) =>
  route("write", linkParams, actors, async (actor, p) => {
    await getUseCase().execute(actor, p);
    return undefined;
  });

/** PUT /api/articles/checklist-questions (owner only). */
export function createReplaceChecklistHandler(getUseCase: () => ReplaceChecklistQuestions, actors: Resolver) {
  return async function PUT(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      const input = replaceChecklistRequestSchema.parse(await body(request));
      return jsonOk(await getUseCase().execute(actor, input), { headers: NO_STORE });
    }, request);
  };
}
