import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import type { Language } from "../domain/working-copy";
import { applyTransition, type TransitionDeps } from "./simple-transition";

/** Cancel a scheduled publish (A-ART-03): back to draft. Needs `publish`. */
export class CancelSchedule {
  constructor(private readonly deps: TransitionDeps) {}

  async execute(actor: Actor, input: { id: string; language: Language }): Promise<ArticleEditorView> {
    requirePermission(actor, "publish");
    return applyTransition(this.deps, actor, input, (translation, now) => translation.cancelSchedule(now), { action: "article_schedule_cancelled" });
  }
}
