import { describe, expect, it } from "vitest";
import { deriveBrandTokens } from "@/shared/vocabulary/brand-colour";
import { previewAboutView, previewFrameView, previewMessageOf, withYear, type IdentityPreviewDraft } from "../settings-preview";

const value = {
  siteName: { ar: "آخر الأخبار مع خالد نصار", en: "Latest News with Khaled Nassar" },
  headerName: { ar: "آخر الأخبار", en: "Latest News" },
  headerSecondLine: { ar: "", en: "with Khaled Nassar" },
  letterMark: { ar: "خ", en: "K" },
  logoMediaId: null,
  brandColour: "#1f4e8c",
  defaultTheme: "light" as const,
  defaultLanguage: "ar" as const,
  opinionStatement: { ar: "منصة شخصية", en: "A personal platform" },
  copyrightLine: { ar: "© {year}", en: "© {year} Latest News" },
};
const draft: IdentityPreviewDraft = { kind: "identity", language: "en", theme: "dark", value, logoUrl: null };
const event = (origin: string, data: unknown) => ({ origin, data }) as MessageEvent;

describe("settings preview messages", () => {
  it("accepts only same-origin messages of a known type", () => {
    expect(previewMessageOf(event("https://site.test", { type: "kn-preview:ready" }), "https://site.test")).toEqual({ type: "kn-preview:ready" });
    expect(previewMessageOf(event("https://evil.test", { type: "kn-preview:ready" }), "https://site.test")).toBeNull();
    expect(previewMessageOf(event("https://site.test", { type: "other" }), "https://site.test")).toBeNull();
    expect(previewMessageOf(event("https://site.test", "kn-preview:ready"), "https://site.test")).toBeNull();
    expect(previewMessageOf(event("https://site.test", { type: "kn-preview:draft", draft }), "https://site.test")).toEqual({ type: "kn-preview:draft", draft });
  });

  it("builds the frame for the draft's language, with its colour and the year", () => {
    const frame = previewFrameView(draft, new Date("2027-03-01T00:00:00Z"));
    expect(frame).toMatchObject({ language: "en", headerName: "Latest News", headerSecondLine: "with Khaled Nassar", letterMark: "K", logo: null });
    expect(frame.brandTokens).toEqual(deriveBrandTokens("#1f4e8c"));
    expect(frame.footer.copyright).toBe("© 2027 Latest News");
    expect(previewFrameView({ ...draft, language: "ar" }).headerSecondLine).toBeNull();
    expect(withYear("{year}–{year}", new Date("2026-06-01T00:00:00Z"))).toBe("2026–2026");
  });

  it("builds the About page for the draft's language as the server would: hidden accounts and empty sections left out", () => {
    const about = {
      photoMediaId: null,
      photoFocus: { x: 0.5, y: 0.3 },
      photoAlt: { ar: "", en: "" },
      name: { ar: "خالد نصار", en: "Khaled Nassar" },
      title: { ar: "صحفي كويتي", en: "Kuwaiti journalist" },
      shortBio: { ar: "صحفي", en: "" },
      longBio: { ar: [], en: [] },
      specialities: { ar: [], en: [] },
      experience: [],
      awards: [],
      hiddenSocials: ["x" as const],
      introVideoUrl: "",
      selectedArticles: { ar: [], en: [] },
      sections: [
        { key: "bio" as const, visible: true },
        { key: "experience" as const, visible: true },
        { key: "articles" as const, visible: true },
      ],
    };
    const accounts = [
      { key: "x", url: "https://x.com/k", visible: true },
      { key: "youtube", url: "https://www.youtube.com/@k", visible: true },
    ];
    const view = previewAboutView({ kind: "about", language: "ar", theme: "light", value: about, photo: null, accounts, opinionStatement: "رأيي" });
    expect(view).toMatchObject({ name: "خالد نصار", sections: ["bio", "articles"], socials: [{ key: "youtube", url: "https://www.youtube.com/@k" }], opinionStatement: "رأيي" });
    expect(previewAboutView({ kind: "about", language: "en", theme: "light", value: about, photo: null, accounts, opinionStatement: "" }).sections).toEqual(["articles"]);
  });
});
