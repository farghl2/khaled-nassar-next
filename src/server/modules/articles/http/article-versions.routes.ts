import { z } from "zod";
import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import type { Actor } from "@/server/platform/permissions/actor";
import { articleLanguageSchema } from "@/shared/contracts/articles.contract";
import {
  publishChangesRequestSchema,
  rewordCorrectionRequestSchema,
  unpublishRequestSchema,
  type CorrectionDto,
  type RevisionDto,
} from "@/shared/contracts/public-articles.contract";
import type { AddTranslation } from "../application/add-translation.use-case";
import type { ArchiveArticle } from "../application/archive-article.use-case";
import type { DuplicateArticle } from "../application/duplicate-article.use-case";
import type { GetRevision } from "../application/get-revision.use-case";
import type { ListRevisions } from "../application/list-revisions.use-case";
import type { MarkTranslationUpToDate } from "../application/mark-translation-up-to-date.use-case";
import type { PublishChanges } from "../application/publish-changes.use-case";
import type { RestoreRevision } from "../application/restore-revision.use-case";
import type { RewordCorrection } from "../application/reword-correction.use-case";
import type { UnpublishTranslation } from "../application/unpublish-translation.use-case";
import type { ArticleRevision, Correction } from "../domain/article-revision";

const NO_STORE = { "Cache-Control": "no-store" };
const idParams = z.object({ id: z.uuid() });
const translationParams = z.object({ id: z.uuid(), language: articleLanguageSchema });
const revisionParams = translationParams.extend({ revisionId: z.uuid() });
const correctionParams = translationParams.extend({ correctionId: z.uuid() });
type Ctx = { params: Promise<Record<string, string>> };
type Resolver = () => ActorResolver;
const body = async (request: Request): Promise<unknown> => request.json().catch(() => ({}));

export function toRevisionDto(revision: ArticleRevision): RevisionDto {
  const { snapshot } = revision;
  return {
    id: revision.id,
    version: revision.version,
    kind: revision.kind,
    note: revision.note,
    createdAt: revision.createdAt.toISOString(),
    createdBy: revision.createdBy,
    riskyConfirmed: revision.riskyConfirmed,
    checklist: revision.checklist,
    snapshot: {
      title: snapshot.title,
      subheadline: snapshot.subheadline,
      whatHappened: snapshot.whatHappened,
      body: snapshot.body,
      sources: snapshot.sources,
      metaTitle: snapshot.metaTitle,
      metaDescription: snapshot.metaDescription,
      slug: snapshot.slug,
    },
  };
}

const toCorrectionDto = (correction: Correction): CorrectionDto => ({
  id: correction.id,
  description: correction.description,
  correctedAt: correction.correctedAt.toISOString(),
  revisionId: correction.revisionId,
});

/** A write route: Origin check, actor, params, body, one use case (CLAUDE.md Rule 14). */
function write<P extends z.ZodType, R>(params: P, actors: Resolver, run: (actor: Actor, params: z.infer<P>, body: unknown) => Promise<R>, status = 200) {
  return async function handler(request: Request, context: Ctx): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      const parsed = params.parse(await context.params);
      return jsonOk(await run(actor, parsed, await body(request)), { status, headers: NO_STORE });
    }, request);
  };
}

function read<P extends z.ZodType, R>(params: P, actors: Resolver, run: (actor: Actor, params: z.infer<P>) => Promise<R>) {
  return async function handler(request: Request, context: Ctx): Promise<Response> {
    return handleRoute(async () => {
      const actor = await actors().resolve(request);
      return jsonOk(await run(actor, params.parse(await context.params)), { headers: NO_STORE });
    });
  };
}

/** POST .../publish-changes (A-ART-05). */
export const createPublishChangesHandler = (getUseCase: () => PublishChanges, actors: Resolver) =>
  write(translationParams, actors, (actor, p, raw) => {
    const input = publishChangesRequestSchema.parse(raw);
    return getUseCase().execute(actor, { ...p, ...input, checklist: input.checklist });
  });

/** POST .../unpublish (A-ART-03). */
export const createUnpublishHandler = (getUseCase: () => UnpublishTranslation, actors: Resolver) =>
  write(translationParams, actors, (actor, p, raw) => getUseCase().execute(actor, { ...p, ...unpublishRequestSchema.parse(raw) }));

/** POST .../mark-up-to-date (A-ART-02). */
export const createMarkUpToDateHandler = (getUseCase: () => MarkTranslationUpToDate, actors: Resolver) =>
  write(translationParams, actors, (actor, p) => getUseCase().execute(actor, p));

/** GET .../versions (A-ART-05). */
export const createListRevisionsHandler = (getUseCase: () => ListRevisions, actors: Resolver) =>
  read(translationParams, actors, async (actor, p) => (await getUseCase().execute(actor, p)).map(toRevisionDto));

/** GET .../versions/{revisionId}. */
export const createGetRevisionHandler = (getUseCase: () => GetRevision, actors: Resolver) =>
  read(revisionParams, actors, async (actor, p) => toRevisionDto(await getUseCase().execute(actor, p)));

/** POST .../versions/{revisionId}/restore (F-J06). */
export const createRestoreRevisionHandler = (getUseCase: () => RestoreRevision, actors: Resolver) =>
  write(revisionParams, actors, (actor, p) => getUseCase().execute(actor, p));

/** PATCH .../corrections/{correctionId}: reword, never delete (A-ART-05). */
export const createRewordCorrectionHandler = (getUseCase: () => RewordCorrection, actors: Resolver) =>
  write(correctionParams, actors, async (actor, p, raw) =>
    toCorrectionDto(await getUseCase().execute(actor, { articleId: p.id, language: p.language, correctionId: p.correctionId, ...rewordCorrectionRequestSchema.parse(raw) })),
  );

/** POST /api/articles/{id}/duplicate. */
export const createDuplicateHandler = (getUseCase: () => DuplicateArticle, actors: Resolver) =>
  write(idParams, actors, (actor, p) => getUseCase().execute(actor, p.id), 201);

/** POST /api/articles/{id}/archive and /restore (`delete`). */
export const createArchiveHandler = (getUseCase: () => ArchiveArticle, actors: Resolver, restore: boolean) =>
  write(idParams, actors, (actor, p) => getUseCase().execute(actor, { id: p.id, restore }));

const addTranslationBody = z.object({ language: articleLanguageSchema });

/** POST /api/articles/{id}/translations: add the other language (A-ART-02). */
export const createAddTranslationHandler = (getUseCase: () => AddTranslation, actors: Resolver) =>
  write(idParams, actors, (actor, p, raw) => getUseCase().execute(actor, { id: p.id, ...addTranslationBody.parse(raw) }), 201);
