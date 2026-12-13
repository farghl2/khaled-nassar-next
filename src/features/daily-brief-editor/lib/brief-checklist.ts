import type { ChecklistQuestionDto } from "@/shared/contracts/public-articles.contract";

export type ChecklistAnswers = Record<string, boolean>;

/** The brief asks spec 03's breaking-news list (spec 06 §2.10): active questions marked for it, in order. */
export function briefQuestions(questions: readonly ChecklistQuestionDto[]): ChecklistQuestionDto[] {
  return questions.filter((question) => question.isActive && question.inBreakingChecklist).sort((a, b) => a.position - b.position);
}

/** Every question answered (none asked is complete), whether an answer is risky, and the list to send. */
export function briefChecklistState(questions: readonly ChecklistQuestionDto[], answers: ChecklistAnswers) {
  const risky = questions.some((question) => question.riskyAnswer !== null && question.id in answers && (answers[question.id] ? "yes" : "no") === question.riskyAnswer);
  const complete = questions.every((question) => question.id in answers);
  return { risky, complete, list: questions.map((question) => ({ questionId: question.id, answer: answers[question.id] === true })) };
}
