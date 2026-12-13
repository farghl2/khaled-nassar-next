import { describe, expect, it } from "vitest";
import { clientFieldErrors } from "../hooks/use-settings-field-errors";
import { brandColourBlocks } from "../components/identity/brand-colour-field";
import { moveItem } from "../components/kit/reorder-list";
import { groupSummaryText } from "../lib/group-summary";
import { shownValue } from "../lib/history-values";
import { canOpenScreen, hasAnySitePermission } from "../lib/settings-screens";
import { normalise, searchSettings, SETTINGS_SEARCH_INDEX } from "../lib/settings-search";
import { sameValue, usableDraft } from "../lib/unsaved-changes";
import { identityValueContract } from "@/shared/contracts/site-settings.contract";

const all = new Set(["identity", "history"]);

describe("settings search", () => {
  it("finds the logo by Arabic or English words whatever the dashboard language", () => {
    expect(searchSettings("شعار", "ar", all).map((hit) => hit.field)).toContain("logoMediaId");
    expect(searchSettings("favicon", "ar", all)[0]).toMatchObject({ field: "logoMediaId", label: "الشعار", href: "/dashboard/settings/identity#field-logoMediaId" });
    expect(searchSettings("logo", "en", all)[0]?.label).toBe("Logo");
  });

  it("ignores diacritics and alef forms, and needs every word", () => {
    expect(normalise("الإعدادات  ")).toBe("الاعدادات");
    expect(searchSettings("لَوْن", "ar", all).map((hit) => hit.field)).toContain("brandColour");
    expect(searchSettings("dark theme", "en", all).map((hit) => hit.field)).toEqual(["defaultTheme"]);
    expect(searchSettings("dark whatsapp", "en", all)).toEqual([]);
  });

  it("links a snake_case screen to its kebab-case URL", () => {
    expect(searchSettings("gptbot", "en", new Set(["ai_crawlers"]))[0]).toMatchObject({ field: "bots-training", href: "/dashboard/settings/ai-crawlers#field-bots-training" });
  });

  it("only returns fields of screens the actor can open", () => {
    expect(searchSettings("logo", "en", new Set(["history"]))).toEqual([]);
    expect(searchSettings("   ", "en", all)).toEqual([]);
  });

  it("has the same fields in both locale files", () => {
    for (const entry of SETTINGS_SEARCH_INDEX) {
      expect(entry.label.ar).not.toBe("");
      expect(entry.label.en).not.toBe("");
      expect(/[a-z]/.test(entry.terms) && /[؀-ۿ]/.test(entry.terms)).toBe(true);
    }
  });
});

describe("unsaved changes", () => {
  it("compares values deeply", () => {
    expect(sameValue({ a: { ar: "x", en: "y" }, b: [1, 2] }, { b: [1, 2], a: { en: "y", ar: "x" } })).toBe(true);
    expect(sameValue({ a: [1, 2] }, { a: [2, 1] })).toBe(false);
    expect(sameValue({ a: null }, { a: "" })).toBe(false);
    expect(sameValue({ a: 1 }, { a: 1, b: 2 })).toBe(false);
  });

  it("keeps a device draft only for the version it was made from, and only when it differs", () => {
    const saved = { colour: "#111111" };
    expect(usableDraft({ version: 2, value: { colour: "#222222" } }, 2, saved)).toEqual({ colour: "#222222" });
    expect(usableDraft({ version: 1, value: { colour: "#222222" } }, 2, saved)).toBeNull();
    expect(usableDraft({ version: 2, value: saved }, 2, saved)).toBeNull();
    expect(usableDraft(null, 2, saved)).toBeNull();
  });
});

describe("form pieces", () => {
  it("moves a row one place up or down, and not past the ends", () => {
    expect(moveItem(["a", "b", "c"], 1, -1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], 1, 1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]);
  });

  it("blocks Save for a malformed or low-contrast colour, not for a warning", () => {
    expect(brandColourBlocks("#0e6b5c")).toBe(false);
    expect(brandColourBlocks("#00796b")).toBe(false);
    expect(brandColourBlocks("#4fbfa8")).toBe(true);
    expect(brandColourBlocks("#0e6b5")).toBe(true);
  });

  it("turns schema problems into one reason per field", () => {
    const parsed = identityValueContract.safeParse({
      siteName: { ar: "", en: "x".repeat(61) },
      headerName: { ar: "a", en: "b" },
      headerSecondLine: { ar: "", en: "" },
      letterMark: { ar: "خ", en: "K" },
      logoMediaId: null,
      brandColour: "teal",
      defaultTheme: "light",
      defaultLanguage: "ar",
      opinionStatement: { ar: "a", en: "b" },
      copyrightLine: { ar: "a", en: "b" },
    });
    expect(parsed.success).toBe(false);
    expect(clientFieldErrors(parsed.success ? [] : parsed.error.issues)).toEqual({ siteName: "required", brandColour: "invalid" });
  });
});

describe("hub and history display", () => {
  const t = ((key: string) => ({ "settings.identity.themes.dark": "Dark" })[key] ?? key) as never;

  it("summarises identity as name and theme", () => {
    expect(groupSummaryText(t, "identity", { siteName: { ar: "آخر الأخبار", en: "Latest News" }, defaultTheme: "dark" }, "en")).toBe("Latest News · Dark");
    expect(groupSummaryText(t, "unknown", {}, "en")).toBe("");
  });

  it("summarises About as the sections shown and flags a language with no bio (F-J30)", () => {
    const words = ((key: string, options?: Record<string, unknown>) => (options ? `${key}:${JSON.stringify(options)}` : key)) as never;
    expect(groupSummaryText(words, "about", { sectionsShown: 5, sectionsTotal: 7, bioMissingIn: [] }, "en")).toBe('settings.about.summary.sections:{"shown":5,"total":7}');
    expect(groupSummaryText(words, "about", { sectionsShown: 5, sectionsTotal: 7, bioMissingIn: ["en"] }, "en")).toContain('settings.about.summary.bioMissing:{"languages":"settings.about.languages.en"}');
  });

  it("summarises the daily brief as its usual time (spec 06 §2.11)", () => {
    const words = ((key: string, options?: Record<string, unknown>) => (options ? `${key}:${JSON.stringify(options)}` : key)) as never;
    expect(groupSummaryText(words, "brief", { usualTime: "07:00" }, "ar")).toBe('settings.brief.summary:{"time":"07:00"}');
  });

  it("shows colours, bilingual text and empty values", () => {
    expect(shownValue("#0e6b5c")).toEqual({ kind: "colour", hex: "#0e6b5c" });
    expect(shownValue({ ar: "أ", en: "A" })).toEqual({ kind: "bilingual", ar: "أ", en: "A" });
    expect(shownValue({ ar: "", en: "" })).toEqual({ kind: "empty" });
    expect(shownValue(null)).toEqual({ kind: "empty" });
    expect(shownValue("dark")).toEqual({ kind: "text", text: "dark" });
    expect(shownValue([1])).toEqual({ kind: "text", text: "[1]" });
  });

  it("shows About's lists per language, the long bio as text, and experience and awards as rows", () => {
    expect(shownValue({ ar: ["السياسة", "الاقتصاد"], en: [] })).toEqual({ kind: "bilingual", ar: "السياسة · الاقتصاد", en: "" });
    expect(shownValue({ ar: [], en: [] })).toEqual({ kind: "empty" });
    const bio = { ar: [{ type: "paragraph", content: [{ text: "سطر " }, { text: "أول", marks: ["bold"] }] }, { type: "paragraph", content: [{ text: "سطر ثاني" }] }], en: [] };
    expect(shownValue(bio)).toEqual({ kind: "bilingual", ar: "سطر أول\nسطر ثاني", en: "" });
    const experience = [{ role: { ar: "محرر", en: "Editor" }, organisation: { ar: "القبس", en: "Al-Qabas" }, fromYear: 2015, toYear: null }];
    expect(shownValue(experience)).toEqual({ kind: "list", items: [{ name: "محرر", detail: "القبس · 2015 –", hidden: false }] });
    expect(shownValue([{ name: { ar: "جائزة", en: "Award" }, year: 2020 }])).toEqual({ kind: "list", items: [{ name: "جائزة", detail: "2020", hidden: false }] });
  });

  it("opens a screen with its permission, history with any Site permission", () => {
    const social = { isOwner: false, permissions: ["siteSocial" as const] };
    expect(hasAnySitePermission(social)).toBe(true);
    expect(canOpenScreen(social, { permission: null })).toBe(true);
    expect(canOpenScreen(social, { permission: "siteIdentity" })).toBe(false);
    expect(canOpenScreen({ isOwner: true, permissions: [] }, { permission: "siteIdentity" })).toBe(true);
    expect(hasAnySitePermission({ isOwner: false, permissions: ["publish"] })).toBe(false);
    // The daily brief's screen opens Settings for staff who only hold "brief" (spec 06 §2.11).
    const briefer = { isOwner: false, permissions: ["brief" as const] };
    expect(hasAnySitePermission(briefer)).toBe(true);
    expect(canOpenScreen(briefer, { permission: "brief" })).toBe(true);
    expect(canOpenScreen(briefer, { permission: "siteIdentity" })).toBe(false);
    expect(hasAnySitePermission(undefined)).toBe(false);
  });
});
