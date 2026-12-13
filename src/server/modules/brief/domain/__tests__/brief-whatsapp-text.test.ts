import { describe, expect, it } from "vitest";
import { BriefDate } from "../brief-date";
import { briefWhatsAppText, formatBriefDate } from "../brief-whatsapp-text";

const items = [
  { position: 1, articleId: null, whatHappened: "قانون الإعلام: المهلة والإعفاءات صارت أوضح", whyItMatters: "إذا عندك حساب إخباري، وضعك يتغير في أبريل.", myTake: "خطوة زينة" },
  { position: 2, articleId: "a-1", whatHappened: "الميزانية", whyItMatters: "الرواتب ما تتأثر.", myTake: null },
];

describe("briefWhatsAppText (spec 06 §3.1)", () => {
  it("builds the Arabic text: title with the date, numbered items, why it matters, UTM link; no take", () => {
    const text = briefWhatsAppText({ language: "ar", briefDate: BriefDate.of("2026-12-02"), items, publicUrl: "https://site.test/ar/brief/2026-12-02" });
    expect(text).toBe(
      [
        "*موجز اليوم · 2 ديسمبر 2026*",
        "",
        "1. *قانون الإعلام: المهلة والإعفاءات صارت أوضح*",
        "ليش يهمك؟ إذا عندك حساب إخباري، وضعك يتغير في أبريل.",
        "",
        "2. *الميزانية*",
        "ليش يهمك؟ الرواتب ما تتأثر.",
        "",
        "الموجز كامل: https://site.test/ar/brief/2026-12-02?utm_source=whatsapp&utm_medium=channel&utm_campaign=brief",
      ].join("\n"),
    );
    expect(text).not.toContain("خطوة زينة");
  });

  it("builds the English text with the English date format", () => {
    const text = briefWhatsAppText({
      language: "en",
      briefDate: BriefDate.of("2026-01-09"),
      items: [{ position: 1, articleId: null, whatHappened: "Budget passed", whyItMatters: "Salaries stay.", myTake: "Good" }],
      publicUrl: "https://site.test/en/brief/2026-01-09",
    });
    expect(text).toBe(
      ["*Today's brief · Jan 9, 2026*", "", "1. *Budget passed*", "Why it matters: Salaries stay.", "", "Full brief: https://site.test/en/brief/2026-01-09?utm_source=whatsapp&utm_medium=channel&utm_campaign=brief"].join("\n"),
    );
  });

  it("formats dates per language with Latin digits (R-LANG-04)", () => {
    expect(formatBriefDate(BriefDate.of("2026-11-27"), "ar")).toBe("27 نوفمبر 2026");
    expect(formatBriefDate(BriefDate.of("2026-11-27"), "en")).toBe("Nov 27, 2026");
  });
});
