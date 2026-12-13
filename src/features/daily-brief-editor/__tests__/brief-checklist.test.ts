import { describe, expect, it } from "vitest";
import type { ChecklistQuestionDto } from "@/shared/contracts/public-articles.contract";
import { briefChecklistState, briefQuestions } from "../lib/brief-checklist";

const question = (id: string, extra: Partial<ChecklistQuestionDto> = {}): ChecklistQuestionDto => ({
  id,
  textAr: `سؤال ${id}`,
  textEn: `Question ${id}`,
  riskyAnswer: null,
  inBreakingChecklist: true,
  isActive: true,
  position: 1,
  ...extra,
});

describe("the brief's checklist (spec 06 §2.10)", () => {
  it("asks only the active questions of the breaking list, in order", () => {
    const asked = briefQuestions([question("b", { position: 2 }), question("a", { position: 1 }), question("c", { inBreakingChecklist: false }), question("d", { isActive: false })]);
    expect(asked.map((entry) => entry.id)).toEqual(["a", "b"]);
  });

  it("is complete once every question is answered, and with no questions at all", () => {
    const asked = [question("a"), question("b")];
    expect(briefChecklistState(asked, { a: true }).complete).toBe(false);
    expect(briefChecklistState(asked, { a: true, b: false })).toEqual({ risky: false, complete: true, list: [{ questionId: "a", answer: true }, { questionId: "b", answer: false }] });
    expect(briefChecklistState([], {}).complete).toBe(true);
  });

  it("flags a risky answer", () => {
    expect(briefChecklistState([question("a", { riskyAnswer: "yes" })], { a: true }).risky).toBe(true);
    expect(briefChecklistState([question("a", { riskyAnswer: "yes" })], { a: false }).risky).toBe(false);
  });
});
