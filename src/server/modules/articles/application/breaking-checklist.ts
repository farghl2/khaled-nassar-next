import type { ChecklistQuestionRepository } from "../domain/article-repository";
import { answerChecklist, type ChecklistAnswerInput, type ChecklistQuestion, questionsFor, type RecordedAnswer } from "../domain/publish-rules";

/**
 * The short breaking checklist (spec 03 §3.7) for other modules: spec 06 asks it before the daily brief is
 * scheduled or published (§2.10). Same questions and the same rule as quick publish, so the same errors:
 * ARTICLE_CHECKLIST_INCOMPLETE and ARTICLE_CHECKLIST_RISKY_NOT_CONFIRMED.
 */
export class BreakingChecklist {
  constructor(private readonly questionRepository: ChecklistQuestionRepository) {}

  /** The active questions of the breaking list, in order. */
  async questions(): Promise<ChecklistQuestion[]> {
    return questionsFor(await this.questionRepository.list(), "breaking");
  }

  /** Every question answered and risky answers confirmed; returns the answers with the wording asked. */
  async check(input: { answers: readonly ChecklistAnswerInput[]; confirmRisky: boolean }): Promise<{ answers: RecordedAnswer[]; risky: boolean }> {
    return answerChecklist(await this.questions(), input.answers, input.confirmRisky);
  }
}
