import { z } from "zod";
import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { articleLanguageSchema } from "@/shared/contracts/articles.contract";
import { publishRequestSchema } from "@/shared/contracts/public-articles.contract";
import type { ListChecklistQuestions } from "../application/list-checklist-questions.use-case";
import type { PublishTranslation } from "../application/publish-translation.use-case";

const NO_STORE = { "Cache-Control": "no-store" };
const translationParams = z.object({ id: z.uuid(), language: articleLanguageSchema });
type Ctx<T> = { params: Promise<T> };
type Resolver = () => ActorResolver;

/** POST /api/articles/{id}/translations/{language}/publish: publish now with the checklist (A-ART-06). */
export function createPublishHandler(getUseCase: () => PublishTranslation, actors: Resolver) {
  return async function POST(request: Request, context: Ctx<{ id: string; language: string }>): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      const params = translationParams.parse(await context.params);
      const input = publishRequestSchema.parse(await request.json().catch(() => ({})));
      return jsonOk(await getUseCase().execute(actor, { ...params, ...input }), { headers: NO_STORE });
    }, request);
  };
}

/** GET /api/articles/checklist-questions: the questions for the publish dialog. */
export function createListChecklistQuestionsHandler(getUseCase: () => ListChecklistQuestions, actors: Resolver) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      return jsonOk(await getUseCase().execute(actor), { headers: NO_STORE });
    });
  };
}
