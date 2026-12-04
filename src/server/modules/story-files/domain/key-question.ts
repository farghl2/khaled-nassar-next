import { fieldInvalid, KeyQuestionLimitError, OrderMismatchError } from "./story-file-errors";
import { cleanText, type Language, LANGUAGES } from "./text";

export const QUESTION_MIN = 5;
export const QUESTION_MAX = 160;
export const ANSWER_MIN = 20;
export const ANSWER_MAX = 400;
export const KEY_QUESTIONS_MAX = 8;
/** Below this many, the dashboard hints "Add at least 3 key questions"; never blocks (§2.7). */
export const KEY_QUESTIONS_HINT_BELOW = 3;

export interface KeyQuestionProps {
  id: string;
  storyFileId: string;
  questionAr: string | null;
  answerAr: string | null;
  questionEn: string | null;
  answerEn: string | null;
  supportingArticleId: string;
  position: number;
  answerUpdatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface KeyQuestionText {
  questionAr?: string | null;
  answerAr?: string | null;
  questionEn?: string | null;
  answerEn?: string | null;
}

type Text = Required<{ [K in keyof KeyQuestionText]: string | null }>;

const suffix = (language: Language) => (language === "ar" ? "Ar" : "En");

function checkText(text: Text): Text {
  const cleaned: Text = {
    questionAr: cleanText("questionAr", text.questionAr, QUESTION_MAX, QUESTION_MIN),
    answerAr: cleanText("answerAr", text.answerAr, ANSWER_MAX, ANSWER_MIN),
    questionEn: cleanText("questionEn", text.questionEn, QUESTION_MAX, QUESTION_MIN),
    answerEn: cleanText("answerEn", text.answerEn, ANSWER_MAX, ANSWER_MIN),
  };
  for (const language of LANGUAGES) {
    const question = cleaned[`question${suffix(language)}`];
    const answer = cleaned[`answer${suffix(language)}`];
    if (question && !answer) throw fieldInvalid(`answer${suffix(language)}`, "required", "Write the answer in this language too");
    if (answer && !question) throw fieldInvalid(`question${suffix(language)}`, "required", "Write the question in this language too");
  }
  if (!cleaned.questionAr && !cleaned.questionEn) throw fieldInvalid("questionAr", "required", "Write the question and answer in at least one language");
  return cleaned;
}

/** A key question with a short answer and its supporting article (spec 05 §3.4, R-FILE-04). */
export class KeyQuestion {
  constructor(public props: KeyQuestionProps) {}

  /** `existingCount` is how many questions the file already has (limit 8). */
  static create(input: KeyQuestionText & { id: string; storyFileId: string; supportingArticleId: string; existingCount: number; now: Date }): KeyQuestion {
    if (input.existingCount >= KEY_QUESTIONS_MAX) throw new KeyQuestionLimitError(KEY_QUESTIONS_MAX);
    const text = checkText({
      questionAr: input.questionAr ?? null,
      answerAr: input.answerAr ?? null,
      questionEn: input.questionEn ?? null,
      answerEn: input.answerEn ?? null,
    });
    return new KeyQuestion({
      id: input.id,
      storyFileId: input.storyFileId,
      ...text,
      supportingArticleId: input.supportingArticleId,
      position: input.existingCount + 1,
      answerUpdatedAt: input.now,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  /** Shown in a language when its question and answer both exist there. */
  isShownIn(language: Language): boolean {
    return Boolean(this.props[`question${suffix(language)}`] && this.props[`answer${suffix(language)}`]);
  }

  /** Applies changes. The answer date moves only when an answer's text changes. */
  update(changes: KeyQuestionText & { supportingArticleId?: string }, now: Date): void {
    const pick = <K extends keyof Text>(key: K) => (changes[key] !== undefined ? changes[key] : this.props[key]);
    const text = checkText({ questionAr: pick("questionAr"), answerAr: pick("answerAr"), questionEn: pick("questionEn"), answerEn: pick("answerEn") });
    const answerChanged = text.answerAr !== this.props.answerAr || text.answerEn !== this.props.answerEn;
    this.props = {
      ...this.props,
      ...text,
      supportingArticleId: changes.supportingArticleId ?? this.props.supportingArticleId,
      answerUpdatedAt: answerChanged ? now : this.props.answerUpdatedAt,
      updatedAt: now,
    };
  }

  /** Positions become 1…n in the given order; the ids must be exactly the file's questions. */
  static reorder(questions: readonly KeyQuestion[], orderedIds: readonly string[], now: Date): void {
    const byId = new Map(questions.map((question) => [question.props.id, question]));
    if (orderedIds.length !== byId.size || new Set(orderedIds).size !== orderedIds.length || orderedIds.some((id) => !byId.has(id))) {
      throw new OrderMismatchError();
    }
    orderedIds.forEach((id, index) => {
      const question = byId.get(id)!;
      question.props = { ...question.props, position: index + 1, updatedAt: now };
    });
  }
}
