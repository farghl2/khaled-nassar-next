import { TYPES_NEEDING_SOURCES, type ArticleType } from "@/shared/vocabulary/article-types";
import {
  ChecklistIncompleteError,
  ChecklistRiskyNotConfirmedError,
  type MissingRequirement,
} from "./article-errors";
import { blockTexts } from "./body-blocks";
import type { WorkingCopy } from "./working-copy";

/** What the requirements need to know about the article around the copy being published. */
export type PublishContext = {
  type: ArticleType | null;
  sectionId: string | null;
  slug: string | null;
  featuredImageId: string | null;
  featuredImageUsable: boolean;
  isSponsored: boolean;
  sponsorName: string | null;
  /** Body media ids that aren't `ready` (from the media module). */
  bodyMediaNotReady: readonly string[];
};

/**
 * Publish requirements (spec 03 §3.6): one pure function for the server checks and the editor's
 * "Ready to publish" list, so the dashboard never re-implements it. Breaking skips points and image (§2.8).
 */
export function missingRequirements(copy: WorkingCopy, context: PublishContext): MissingRequirement[] {
  const missing: MissingRequirement[] = [];
  const breaking = context.type === "breaking";
  if (!copy.title.trim()) missing.push({ code: "HEADLINE", field: "title" });
  if (!breaking && copy.whatHappened.length < 2) missing.push({ code: "WHAT_HAPPENED", field: "whatHappened.0" });
  if (!context.sectionId) missing.push({ code: "SECTION", field: "sectionId" });
  if (!context.type) missing.push({ code: "TYPE", field: "type" });
  if (!breaking && (!context.featuredImageId || !context.featuredImageUsable)) {
    missing.push({ code: "FEATURED_IMAGE", field: "featuredImageId" });
  }
  if (!context.slug) missing.push({ code: "SLUG", field: "slug" });
  if (context.type && TYPES_NEEDING_SOURCES.includes(context.type) && copy.sources.length === 0) {
    missing.push({ code: "SOURCES", field: "sources.0" });
  }
  if (context.isSponsored && !context.sponsorName?.trim()) missing.push({ code: "SPONSOR", field: "sponsorName" });
  if (context.bodyMediaNotReady.length > 0) {
    const index = copy.body.findIndex(
      (block) =>
        (block.type === "image" && context.bodyMediaNotReady.includes(block.mediaId)) ||
        (block.type === "gallery" && block.mediaIds.some((id) => context.bodyMediaNotReady.includes(id))),
    );
    missing.push({ code: "MEDIA_READY", field: `body.${Math.max(index, 0)}` });
  }
  return missing;
}

/* ---------- Pre-publish checklist (spec 03 §3.7, A-ART-06) ---------- */

export type RiskyAnswer = "yes" | "no" | null;

export type ChecklistQuestion = {
  id: string;
  textAr: string;
  textEn: string;
  riskyAnswer: RiskyAnswer;
  inBreakingChecklist: boolean;
  isActive: boolean;
  position: number;
};

export type ChecklistAnswerInput = { questionId: string; answer: boolean };

export type RecordedAnswer = { questionId: string; answer: boolean; questionTextAr: string; questionTextEn: string };

/** The questions asked: the active ones, or the active breaking ones for type `breaking`. */
export function questionsFor(questions: readonly ChecklistQuestion[], type: ArticleType | null): ChecklistQuestion[] {
  return questions
    .filter((question) => question.isActive && (type !== "breaking" || question.inBreakingChecklist))
    .sort((a, b) => a.position - b.position);
}

/** Checks every asked question has an answer and risky answers are confirmed; copies the wording. */
export function answerChecklist(
  asked: readonly ChecklistQuestion[],
  answers: readonly ChecklistAnswerInput[],
  confirmRisky: boolean,
): { answers: RecordedAnswer[]; risky: boolean } {
  const byId = new Map(answers.map((answer) => [answer.questionId, answer.answer]));
  const unanswered = asked.filter((question) => !byId.has(question.id)).map((question) => question.id);
  if (unanswered.length > 0) throw new ChecklistIncompleteError(unanswered);

  const recorded = asked.map((question) => ({
    questionId: question.id,
    answer: byId.get(question.id) === true,
    questionTextAr: question.textAr,
    questionTextEn: question.textEn,
  }));
  const risky = asked.some((question) => {
    if (question.riskyAnswer === null) return false;
    const answer = byId.get(question.id) === true ? "yes" : "no";
    return answer === question.riskyAnswer;
  });
  if (risky && !confirmRisky) throw new ChecklistRiskyNotConfirmedError();
  return { answers: recorded, risky };
}

/* ---------- Answer readiness (spec 03 §3.8, A-ART-11) ---------- */

export type ReadinessCode =
  | "HEADLINE_NAMES_TOPIC"
  | "FIRST_POINT_ONE_SENTENCE"
  | "SOURCE_WITH_LINK"
  | "ENTITY_TAG"
  | "META_DESCRIPTION"
  | "QUESTION_HEADING"
  | "STORY_FILE";

export type AnswerReadiness = { passed: number; total: number; items: { code: ReadinessCode; ok: boolean }[] };

const QUESTION_STARTS = ["what", "why", "how", "when", "where", "who", "ما", "ماذا", "ليش", "لماذا", "شلون", "كيف", "متى", "وين", "مين", "من"];

function isQuestion(text: string): boolean {
  const trimmed = text.trim();
  if (/[?؟]$/.test(trimmed)) return true;
  const first = trimmed.split(/\s+/)[0]?.toLowerCase() ?? "";
  return QUESTION_STARTS.includes(first);
}

/**
 * Never blocks publishing. "Belongs to a story file, if one fits" passes when the article is in a file or
 * no active file exists (spec 05 §2.11); it is left out when the caller doesn't know about files.
 */
export function answerReadiness(
  copy: WorkingCopy,
  context: { type: ArticleType | null; tagKinds: readonly string[]; storyFile?: { linked: boolean; activeFilesExist: boolean } },
): AnswerReadiness {
  const title = copy.title.trim();
  const firstPoint = copy.whatHappened[0] ?? "";
  const sentenceEnds = (firstPoint.trim().slice(0, -1).match(/[.!?؟]/g) ?? []).length;
  const items: { code: ReadinessCode; ok: boolean }[] = [
    { code: "HEADLINE_NAMES_TOPIC", ok: title.split(/\s+/).filter(Boolean).length >= 4 && !/(\?|…|\.\.\.)$/.test(title) },
    { code: "FIRST_POINT_ONE_SENTENCE", ok: firstPoint.trim().length > 0 && sentenceEnds === 0 },
    { code: "SOURCE_WITH_LINK", ok: copy.sources.some((source) => source.url !== null) },
    { code: "ENTITY_TAG", ok: context.tagKinds.some((kind) => kind === "person" || kind === "organisation" || kind === "place") },
    { code: "META_DESCRIPTION", ok: Boolean(copy.metaDescription?.trim()) },
  ];
  if (context.storyFile) items.push({ code: "STORY_FILE", ok: context.storyFile.linked || !context.storyFile.activeFilesExist });
  if (context.type === "explainer") {
    const headings = copy.body.filter((block) => block.type === "heading").map((block) => blockTexts([block])[0] ?? "");
    items.push({ code: "QUESTION_HEADING", ok: headings.some(isQuestion) });
  }
  return { passed: items.filter((item) => item.ok).length, total: items.length, items };
}

/** First "What happened" point, or the headline: what cards and the WhatsApp text lead with. */
export function leadLine(copy: WorkingCopy, cardLine: string | null): string {
  return cardLine?.trim() || copy.whatHappened[0] || copy.title;
}

