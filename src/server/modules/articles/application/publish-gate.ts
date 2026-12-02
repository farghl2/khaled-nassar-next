import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { Article } from "../domain/article";
import { RequirementsMissingError } from "../domain/article-errors";
import type { ArticleTranslation } from "../domain/article-translation";
import type { ChecklistQuestionRepository } from "../domain/article-repository";
import { answerChecklist, questionsFor, type ChecklistAnswerInput, type RecordedAnswer } from "../domain/publish-rules";
import type { ArticleEditorAssembler } from "./article-editor-view";

/**
 * What every action that changes what readers see checks first (spec 03 §3.2, §2.9): `publish`
 * (and `breaking` for breaking news), the publish requirements and, when asked, the checklist.
 */
export class PublishGate {
  constructor(
    private readonly editor: ArticleEditorAssembler,
    private readonly questions: ChecklistQuestionRepository,
  ) {}

  async check(
    actor: Actor,
    article: Article,
    translation: ArticleTranslation,
    checklist: { answers: readonly ChecklistAnswerInput[]; confirmRisky?: boolean } | null,
  ): Promise<{ answers: RecordedAnswer[]; risky: boolean }> {
    requirePermission(actor, "publish");
    article.assertNotArchived();
    if (article.props.type === "breaking") requirePermission(actor, "breaking");
    const { requirements } = await this.editor.checks(article, translation);
    if (requirements.length > 0) throw new RequirementsMissingError(requirements);
    if (!checklist) return { answers: [], risky: false };
    return answerChecklist(questionsFor(await this.questions.list(), article.props.type), checklist.answers, checklist.confirmRisky === true);
  }
}
