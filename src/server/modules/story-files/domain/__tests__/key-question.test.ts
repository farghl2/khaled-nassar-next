import { KeyQuestion } from "../key-question";
import { KeyQuestionLimitError, OrderMismatchError } from "../story-file-errors";

const now = new Date("2026-12-04T10:00:00Z");
const later = new Date("2026-12-04T11:00:00Z");

const question = (overrides: Partial<Parameters<typeof KeyQuestion.create>[0]> = {}) =>
  KeyQuestion.create({
    id: "q-1",
    storyFileId: "f-1",
    questionAr: "متى يطبق القانون؟",
    answerAr: "يطبق بعد نشره في الجريدة الرسمية بشهر.",
    supportingArticleId: "a-1",
    existingCount: 0,
    now,
    ...overrides,
  });

describe("KeyQuestion (spec 05 §3.4)", () => {
  it("is created last, with its answer date", () => {
    const created = question({ existingCount: 2 });
    expect(created.props.position).toBe(3);
    expect(created.props.answerUpdatedAt).toEqual(now);
    expect(created.isShownIn("ar")).toBe(true);
    expect(created.isShownIn("en")).toBe(false);
  });

  it("allows at most 8", () => {
    expect(() => question({ existingCount: 7 })).not.toThrow();
    expect(() => question({ existingCount: 8 })).toThrow(KeyQuestionLimitError);
  });

  it("needs question and answer together in a language", () => {
    expect(() => question({ questionEn: "When does it apply?" })).toThrow(expect.objectContaining({ fieldErrors: { answerEn: ["required"] } }));
    expect(() => question({ answerEn: "A month after it is published in the gazette." })).toThrow(
      expect.objectContaining({ fieldErrors: { questionEn: ["required"] } }),
    );
  });

  it("needs at least one language", () => {
    expect(() => question({ questionAr: null, answerAr: null })).toThrow(expect.objectContaining({ fieldErrors: { questionAr: ["required"] } }));
  });

  it.each([
    ["questionAr", "متى؟"],
    ["answerAr", "قصير جداً"],
    ["answerAr", "ج".repeat(401)],
  ] as const)("refuses %s with a bad length", (field, value) => {
    expect(() => question({ [field]: value })).toThrow(expect.objectContaining({ fieldErrors: { [field]: ["length"] } }));
  });

  it("moves the answer date only when an answer changes", () => {
    const created = question();
    created.update({ questionAr: "متى يبدأ تطبيق القانون؟" }, later);
    expect(created.props.answerUpdatedAt).toEqual(now);

    created.update({ answerAr: "يبدأ التطبيق بعد شهر من النشر في الجريدة." }, later);
    expect(created.props.answerUpdatedAt).toEqual(later);
  });

  it("reorders to the given full list", () => {
    const a = question({ id: "q-1" });
    const b = question({ id: "q-2", existingCount: 1 });
    KeyQuestion.reorder([a, b], ["q-2", "q-1"], later);
    expect([a.props.position, b.props.position]).toEqual([2, 1]);

    expect(() => KeyQuestion.reorder([a, b], ["q-1"], later)).toThrow(OrderMismatchError);
    expect(() => KeyQuestion.reorder([a, b], ["q-1", "q-1"], later)).toThrow(OrderMismatchError);
    expect(() => KeyQuestion.reorder([a, b], ["q-1", "q-3"], later)).toThrow(OrderMismatchError);
  });
});
