import { can, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import { NotYourArticleError } from "../domain/article-errors";
import type { Language } from "../domain/working-copy";
import { applyTransition, type TransitionDeps } from "./simple-transition";

/** Take a submission back to draft (A-USER-02): its submitter, or someone with `publish`. */
export class WithdrawFromReview {
  constructor(private readonly deps: TransitionDeps) {}

  async execute(actor: Actor, input: { id: string; language: Language }): Promise<ArticleEditorView> {
    return applyTransition(
      this.deps,
      actor,
      input,
      (translation, now) => {
        if (!can(actor, "publish") && translation.props.submittedBy !== actor.id) throw new NotYourArticleError();
        translation.withdraw(now);
      },
      { action: "article_withdrawn_from_review" },
    );
  }
}
