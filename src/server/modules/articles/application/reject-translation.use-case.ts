import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import type { Language } from "../domain/working-copy";
import { applyTransition, type TransitionDeps } from "./simple-transition";

/** Reject a submitted article with a reason the writer sees (A-USER-02, F-J22). Needs `publish`. */
export class RejectTranslation {
  constructor(private readonly deps: TransitionDeps) {}

  async execute(actor: Actor, input: { id: string; language: Language; reason: string }): Promise<ArticleEditorView> {
    requirePermission(actor, "publish");
    return applyTransition(this.deps, actor, input, (translation, now) => translation.reject(input.reason, actor.id, now), {
      action: "article_rejected",
      details: { reason: input.reason.trim() },
    });
  }
}
