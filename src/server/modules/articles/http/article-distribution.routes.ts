import { z } from "zod";
import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { articleLanguageSchema } from "@/shared/contracts/articles.contract";
import { publishRequestSchema } from "@/shared/contracts/public-articles.contract";
import type { GetShareText } from "../application/get-share-text.use-case";
import type { ListSectionOptions } from "../application/list-section-options.use-case";
import type { QuickPublish } from "../application/quick-publish.use-case";
import type { RenderShareCard } from "../application/render-share-card.use-case";
import type { SetCardLine } from "../application/set-card-line.use-case";

const NO_STORE = { "Cache-Control": "no-store" };
const translationParams = z.object({ id: z.uuid(), language: articleLanguageSchema });
type Resolver = () => ActorResolver;
type Ctx = { params: Promise<Record<string, string>> };
const body = async (request: Request): Promise<unknown> => request.json().catch(() => ({}));

export const quickPublishRequestSchema = publishRequestSchema.extend({
  clientId: z.uuid(),
  language: articleLanguageSchema,
  headline: z.string().min(1).max(120),
  twoLines: z.string().max(240).optional(),
  imageId: z.uuid().optional(),
  sectionId: z.uuid(),
  slug: z.string().max(200),
});
export const cardLineRequestSchema = z.object({ line: z.string().max(120).nullable() });

/** POST /api/articles/quick: breaking news from a phone; 201 when created, 200 when the phone retried (A-QUICK-01). */
export function createQuickPublishHandler(getUseCase: () => QuickPublish, actors: Resolver) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      const { view, created } = await getUseCase().execute(actor, quickPublishRequestSchema.parse(await body(request)));
      return jsonOk(view, { status: created ? 201 : 200, headers: NO_STORE });
    }, request);
  };
}

/** GET .../share-text: the WhatsApp text and card links (A-ART-09). */
export function createShareTextHandler(getUseCase: () => GetShareText, actors: Resolver) {
  return async function GET(request: Request, context: Ctx): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      return jsonOk(await getUseCase().execute(actor, translationParams.parse(await context.params)), { headers: NO_STORE });
    });
  };
}

/** PUT .../card-line (A-ART-08). */
export function createCardLineHandler(getUseCase: () => SetCardLine, actors: Resolver) {
  return async function PUT(request: Request, context: Ctx): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      const params = translationParams.parse(await context.params);
      return jsonOk(await getUseCase().execute(actor, { ...params, ...cardLineRequestSchema.parse(await body(request)) }), { headers: NO_STORE });
    }, request);
  };
}

const cardParams = z.object({ language: articleLanguageSchema, slug: z.string().max(120), size: z.enum(["landscape", "portrait"]) });

/**
 * GET /{language}/articles/{slug}/card/{size}: the share card PNG, public because it is the Open Graph
 * image. Cached by the CDN; the URL carries the version (?v=) so a new version gets a new card.
 */
export function createShareCardHandler(getUseCase: () => RenderShareCard) {
  return async function GET(_request: Request, context: Ctx): Promise<Response> {
    const parsed = cardParams.safeParse(await context.params);
    if (!parsed.success) return new Response("Not found", { status: 404 });
    const { language, slug, size } = parsed.data;
    const card = await getUseCase().execute({ language, slug, size });
    if (!card) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(card.png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800",
        "Content-Disposition": `inline; filename="${slug}-${size}.png"`,
      },
    });
  };
}

/** GET /api/articles/section-options. */
export function createSectionOptionsHandler(getUseCase: () => ListSectionOptions, actors: Resolver) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      return jsonOk(await getUseCase().execute(actor), { headers: NO_STORE });
    });
  };
}
