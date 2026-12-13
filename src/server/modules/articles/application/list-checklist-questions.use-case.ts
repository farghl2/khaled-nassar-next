import { requireAnyPermission, type Actor } from "@/server/platform/permissions/actor";
import type { ChecklistQuestionDto } from "@/shared/contracts/public-articles.contract";
import type { ChecklistQuestionRepository } from "../domain/article-repository";

/** The pre-publish checklist (A-ART-06) for the publish dialog and, for the owner, its settings page. */
export class ListChecklistQuestions {
  constructor(private readonly questions: ChecklistQuestionRepository) {}

  async execute(actor: Actor): Promise<ChecklistQuestionDto[]> {
    // `brief`: the daily brief asks the breaking list before it goes out (spec 06 §2.10).
    requireAnyPermission(actor, ["viewContent", "draft", "publish", "breaking", "brief"]);
    return this.questions.list();
  }
}
