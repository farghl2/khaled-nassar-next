import { describe, expect, it } from "vitest";
import { answerChecklist, answerReadiness, leadLine, missingRequirements, questionsFor, type ChecklistQuestion, type PublishContext } from "../publish-rules";
import { applyPatch, EMPTY_COPY } from "../working-copy";

const ready = applyPatch(EMPTY_COPY, { title: "Kuwait passes the new media law", whatHappened: ["One.", "Two."] });
const context: PublishContext = {
  type: "news",
  sectionId: "s-1",
  slug: "media-law",
  featuredImageId: "m-1",
  featuredImageUsable: true,
  isSponsored: false,
  sponsorName: null,
  bodyMediaNotReady: [],
};

describe("publish requirements (spec 03 §3.6)", () => {
  it("passes a complete article", () => {
    expect(missingRequirements(ready, context)).toEqual([]);
  });

  it.each([
    ["HEADLINE", { ...ready, title: "" }, context],
    ["WHAT_HAPPENED", { ...ready, whatHappened: ["one"] }, context],
    ["SECTION", ready, { ...context, sectionId: null }],
    ["TYPE", ready, { ...context, type: null }],
    ["FEATURED_IMAGE", ready, { ...context, featuredImageId: null }],
    ["FEATURED_IMAGE", ready, { ...context, featuredImageUsable: false }],
    ["SLUG", ready, { ...context, slug: null }],
    ["SOURCES", ready, { ...context, type: "report" as const }],
    ["SPONSOR", ready, { ...context, isSponsored: true }],
  ])("reports %s", (code, copy, ctx) => {
    expect(missingRequirements(copy, ctx).map((item) => item.code)).toEqual([code]);
  });

  it("points MEDIA_READY at the block with the file", () => {
    const copy = { ...ready, body: [{ type: "paragraph" as const, content: [] }, { type: "gallery" as const, mediaIds: ["a", "b"] }] };
    expect(missingRequirements(copy, { ...context, bodyMediaNotReady: ["b"] })).toEqual([{ code: "MEDIA_READY", field: "body.1" }]);
  });

  it("doesn't need points or an image for breaking (§2.8)", () => {
    expect(missingRequirements({ ...ready, whatHappened: [] }, { ...context, type: "breaking", featuredImageId: null })).toEqual([]);
  });
});

const questions: ChecklistQuestion[] = [
  { id: "amir", textAr: "أمير؟", textEn: "Amir?", riskyAnswer: "yes", inBreakingChecklist: true, isActive: true, position: 1 },
  { id: "sources", textAr: "مصدرين؟", textEn: "Two sources?", riskyAnswer: "no", inBreakingChecklist: true, isActive: true, position: 3 },
  { id: "sponsored", textAr: "ممول؟", textEn: "Sponsored?", riskyAnswer: null, inBreakingChecklist: false, isActive: true, position: 2 },
  { id: "old", textAr: "قديم", textEn: "Old", riskyAnswer: "yes", inBreakingChecklist: false, isActive: false, position: 4 },
];

describe("pre-publish checklist (spec 03 §3.7)", () => {
  it("asks the active questions in order, or the breaking ones", () => {
    expect(questionsFor(questions, "news").map((q) => q.id)).toEqual(["amir", "sponsored", "sources"]);
    expect(questionsFor(questions, "breaking").map((q) => q.id)).toEqual(["amir", "sources"]);
  });

  it("needs every answer", () => {
    expect(() => answerChecklist(questionsFor(questions, "news"), [{ questionId: "amir", answer: false }], false)).toThrow(
      expect.objectContaining({ code: "ARTICLE_CHECKLIST_INCOMPLETE" }),
    );
  });

  it("needs a confirmation for a risky yes, and for a risky no", () => {
    const asked = questionsFor(questions, "breaking");
    expect(() => answerChecklist(asked, [{ questionId: "amir", answer: true }, { questionId: "sources", answer: true }], false)).toThrow(
      expect.objectContaining({ code: "ARTICLE_CHECKLIST_RISKY_NOT_CONFIRMED" }),
    );
    expect(() => answerChecklist(asked, [{ questionId: "amir", answer: false }, { questionId: "sources", answer: false }], false)).toThrow();
    const confirmed = answerChecklist(asked, [{ questionId: "amir", answer: true }, { questionId: "sources", answer: true }], true);
    expect(confirmed.risky).toBe(true);
  });

  it("copies the wording of each question", () => {
    const result = answerChecklist(questionsFor(questions, "breaking"), [{ questionId: "amir", answer: false }, { questionId: "sources", answer: true }], false);
    expect(result).toEqual({
      risky: false,
      answers: [
        { questionId: "amir", answer: false, questionTextAr: "أمير؟", questionTextEn: "Amir?" },
        { questionId: "sources", answer: true, questionTextAr: "مصدرين؟", questionTextEn: "Two sources?" },
      ],
    });
  });
});

describe("answer readiness (spec 03 §3.8)", () => {
  it("scores the five items, never blocking", () => {
    const empty = answerReadiness(EMPTY_COPY, { type: "news", tagKinds: [] });
    expect(empty).toMatchObject({ passed: 0, total: 5 });
    const good = applyPatch(EMPTY_COPY, {
      title: "Kuwait passes the new media law",
      whatHappened: ["The law needs a licence for news services"],
      sources: [{ description: "Gazette", url: "https://kuwaitalyawm.media.gov.kw" }],
      metaDescription: "desc",
    });
    expect(answerReadiness(good, { type: "news", tagKinds: ["organisation"] })).toMatchObject({ passed: 5, total: 5 });
  });

  it("flags a teaser headline and a two-sentence first point", () => {
    const copy = applyPatch(EMPTY_COPY, { title: "What happened next in the assembly?", whatHappened: ["One. Two."] });
    const items = answerReadiness(copy, { type: "news", tagKinds: ["topic"] }).items;
    expect(items.find((item) => item.code === "HEADLINE_NAMES_TOPIC")?.ok).toBe(false);
    expect(items.find((item) => item.code === "FIRST_POINT_ONE_SENTENCE")?.ok).toBe(false);
    expect(items.find((item) => item.code === "ENTITY_TAG")?.ok).toBe(false);
  });

  it("adds the question heading item for explainers only", () => {
    const copy = applyPatch(EMPTY_COPY, { body: [{ type: "heading", level: 2, content: [{ text: "شلون يطبق القانون" }] }] });
    const result = answerReadiness(copy, { type: "explainer", tagKinds: [] });
    expect(result.total).toBe(6);
    expect(result.items.at(-1)).toEqual({ code: "QUESTION_HEADING", ok: true });
    const plain = applyPatch(EMPTY_COPY, { body: [{ type: "heading", level: 2, content: [{ text: "Background" }] }] });
    expect(answerReadiness(plain, { type: "explainer", tagKinds: [] }).items.at(-1)?.ok).toBe(false);
  });

  it("leads cards with the card line, the first point, then the headline", () => {
    expect(leadLine(ready, " mine ")).toBe("mine");
    expect(leadLine(ready, null)).toBe("One.");
    expect(leadLine({ ...ready, whatHappened: [] }, null)).toBe(ready.title);
  });
});
