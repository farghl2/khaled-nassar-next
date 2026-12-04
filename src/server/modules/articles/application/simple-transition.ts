import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import type { ArticleTranslation } from "../domain/article-translation";
import type { ArticleRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import { assertCanSee } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";

export type TransitionDeps = { articles: ArticleRepository; editor: ArticleEditorAssembler; audit: AuditLog; clock: ClockPort };

/** Load, check, change one translation's status, save, audit: shared by the small review and schedule moves. */
export async function applyTransition(
  deps: TransitionDeps,
  actor: Actor,
  input: { id: string; language: Language },
  change: (translation: ArticleTranslation, now: Date) => void,
  audit: { action: string; details?: Record<string, unknown> },
): Promise<ArticleEditorView> {
  const article = assertCanSee(actor, await deps.articles.findById(input.id));
  const translation = article.translation(input.language);
  change(translation, deps.clock.now());
  await deps.articles.save(article);
  await deps.audit.record({ actorId: actor.id, action: audit.action, entityType: "article_translation", entityId: translation.props.id, details: audit.details });
  return deps.editor.view(article, actor);
}
