import { MovableClock } from "@/server/platform/testing/fakes";
import { IDENTITY_DEFAULTS } from "../../domain/groups/identity";
import type { PublicMenuSection, PublicSections } from "../ports/site-settings-ports";
import { SOCIAL_DEFAULTS } from "../../domain/groups/social";
import { HOME_BLOCKS } from "@/shared/vocabulary/site-navigation";
import { GetBriefUsualTime, GetDefaultLanguage, GetHomeLayout, GetSharingDefaults, GetSiteFrame, GetSiteIdentity } from "../public.use-cases";
import type { PublishedPageLink } from "../public-pages.use-cases";
import { FakeSettingsMedia, InMemorySettingsRepository } from "./fakes/in-memory-site-settings";

class StubSections implements PublicSections {
  constructor(private readonly rows: PublicMenuSection[]) {}
  async list() {
    return this.rows;
  }
}

const PRIVACY: PublishedPageLink = { id: "page-privacy", kind: "privacy", slug: "privacy", title: { ar: "سياسة الخصوصية", en: "Privacy policy" }, contentUpdatedAt: null };
const CUSTOM: PublishedPageLink = { id: "page-faq", kind: "custom", slug: "faq", title: { ar: "أسئلة", en: "FAQ" }, contentUpdatedAt: null };

function frameKit(sections: PublicMenuSection[] = [], published: PublishedPageLink[] = []) {
  const settings = new InMemorySettingsRepository();
  const media = new FakeSettingsMedia();
  const identity = new GetSiteIdentity(settings);
  const frame = new GetSiteFrame(identity, settings, media, new StubSections(sections), new MovableClock(new Date("2026-12-12T10:00:00Z")), { execute: async () => published });
  const saveIdentity = (change: Partial<typeof IDENTITY_DEFAULTS>) =>
    settings.save({ key: "identity", value: { ...IDENTITY_DEFAULTS, ...change }, expectedVersion: 0, now: new Date(), updatedBy: "u1" });
  const saveGroup = (key: string, value: Record<string, unknown>) => settings.save({ key, value, expectedVersion: 0, now: new Date(), updatedBy: "u1" });
  return {
    settings,
    media,
    frame,
    saveIdentity,
    saveGroup,
    defaultLanguage: new GetDefaultLanguage(identity),
    homeLayout: new GetHomeLayout(settings),
    sharing: new GetSharingDefaults(settings),
    briefTime: new GetBriefUsualTime(settings),
  };
}

describe("GetSiteFrame", () => {
  it("links About, the published pages and the corrections log in the footer, and resolves menu page items", async () => {
    const { frame, saveGroup } = frameKit([], [PRIVACY, CUSTOM]);
    await saveGroup("menu", {
      items: [
        { id: "faq-item", kind: "page", pageId: "page-faq", label: { ar: "", en: "" }, visible: true },
        { id: "gone-item", kind: "page", pageId: "page-deleted", label: { ar: "محذوفة", en: "Gone" }, visible: true },
      ],
    });
    const en = await frame.execute({ language: "en" });
    expect(en.footer.links).toEqual([
      { key: "about", href: "/en/about", label: null },
      { key: "page-privacy", href: "/en/privacy", label: "Privacy policy" },
      { key: "page-faq", href: "/en/faq", label: "FAQ" },
      { key: "corrections", href: "/en/corrections", label: null },
    ]);
    expect(en.menu.filter((item) => item.kind === "link" && item.href === "/en/faq")).toEqual([{ kind: "link", key: "faq-item", href: "/en/faq", label: "FAQ" }]);
    expect(en.menu.some((item) => item.key === "gone-item")).toBe(false);
  });

  it("gives the defaults before the first save, in the language asked for", async () => {
    const { frame } = frameKit();
    const ar = await frame.execute({ language: "ar" });
    expect(ar).toMatchObject({ siteName: "آخر الأخبار مع خالد نصار", headerName: "آخر الأخبار", headerSecondLine: "مع خالد نصار", letterMark: "خ", logo: null, defaultTheme: "light" });
    expect(ar.footer.copyright).toBe("© 2026 آخر الأخبار مع خالد نصار");
    expect(ar.brandTokens.light.primary).toBe("#0e6b5c");
    const en = await frame.execute({ language: "en" });
    expect(en.siteName).toBe("Latest News with Khaled Nassar");
    expect(en.menu[0]).toMatchObject({ key: "home", href: "/en" });
  });

  it("uses the saved identity: names, colour tokens, no second line", async () => {
    const { frame, saveIdentity } = frameKit();
    await saveIdentity({ headerName: { ar: "الأخبار", en: "News" }, headerSecondLine: { ar: "", en: " " }, brandColour: "#1f4e8c" });
    const ar = await frame.execute({ language: "ar" });
    expect(ar.headerName).toBe("الأخبار");
    expect(ar.headerSecondLine).toBeNull();
    expect(ar.brandTokens.light.primary).toBe("#1f4e8c");
    expect((await frame.execute({ language: "en" })).headerSecondLine).toBeNull();
  });

  it("gives the logo's URL when one is set", async () => {
    const { frame, media, saveIdentity } = frameKit();
    media.ready("logo-1");
    await saveIdentity({ logoMediaId: "logo-1" });
    expect((await frame.execute({ language: "ar" })).logo).toEqual({ url: "https://media.test/logo-1.webp", width: 800, height: 800 });
  });

  it("lists only the sections with articles in the language under Sections", async () => {
    const { frame } = frameKit([
      { id: "s1", slug: "politics", nameAr: "سياسة", nameEn: "Politics", hasArticles: true },
      { id: "s2", slug: "economy", nameAr: "اقتصاد", nameEn: "Economy", hasArticles: false },
    ]);
    const sections = (await frame.execute({ language: "en" })).menu.find((item) => item.kind === "sections");
    expect(sections).toEqual({ kind: "sections", key: "sections", label: null, sections: [{ name: "Politics", href: "/en/sections/politics" }] });
  });

  it("drops Sections when no section has articles", async () => {
    const { frame } = frameKit([{ id: "s2", slug: "economy", nameAr: "اقتصاد", nameEn: "Economy", hasArticles: false }]);
    expect((await frame.execute({ language: "ar" })).menu.some((item) => item.kind === "sections")).toBe(false);
  });
});

describe("GetSiteFrame with saved navigation and accounts", () => {
  it("follows the saved menu: order, hidden items, own labels, section items", async () => {
    const { frame, saveGroup } = frameKit([{ id: "s1", slug: "politics", nameAr: "سياسة", nameEn: "Politics", hasArticles: true }]);
    await saveGroup("menu", {
      items: [
        { id: "opinion", kind: "builtin", key: "opinion", label: { ar: "رأيي", en: "" }, visible: true },
        { id: "files", kind: "builtin", key: "files", label: { ar: "", en: "" }, visible: false },
        { id: "m1", kind: "section", sectionId: "s1", label: { ar: "", en: "" }, visible: true },
      ],
    });
    const menu = (await frame.execute({ language: "ar" })).menu;
    expect(menu.slice(0, 2)).toEqual([
      { kind: "link", key: "opinion", href: "/ar/opinion", label: "رأيي" },
      { kind: "link", key: "m1", href: "/ar/sections/politics", label: "سياسة" },
    ]);
    // Built-ins missing from the saved menu are added hidden, so nothing else shows.
    expect(menu).toHaveLength(2);
  });

  it("shows the accounts with a link that are switched on, in network order", async () => {
    const { frame, saveGroup } = frameKit();
    await saveGroup("social", {
      ...SOCIAL_DEFAULTS,
      accounts: { ...SOCIAL_DEFAULTS.accounts, youtube: { url: "https://www.youtube.com/@kn", visible: true }, x: { url: "https://x.com/kn", visible: true }, instagram: { url: "https://www.instagram.com/kn", visible: false } },
    });
    expect((await frame.execute({ language: "en" })).footer.socials).toEqual([
      { key: "x", url: "https://x.com/kn" },
      { key: "youtube", url: "https://www.youtube.com/@kn" },
    ]);
  });
});

describe("GetHomeLayout", () => {
  it("gives every block before the first save, then the visible ones in the saved order", async () => {
    const { homeLayout, saveGroup } = frameKit();
    expect(await homeLayout.execute()).toEqual([...HOME_BLOCKS]);
    await saveGroup("home", { blocks: [...HOME_BLOCKS].reverse().map((key) => ({ key, visible: key !== "most_read" })) });
    const blocks = await homeLayout.execute();
    expect(blocks[0]).toBe("whatsapp_signup");
    expect(blocks).not.toContain("most_read");
  });
});

describe("GetSharingDefaults", () => {
  it("gives the template, the English channel falling back to Arabic, and the X handle", async () => {
    const { sharing, saveGroup } = frameKit();
    expect(await sharing.execute()).toEqual({ whatsappTemplate: SOCIAL_DEFAULTS.whatsappTemplate, whatsappChannel: { ar: null, en: null }, xHandle: null });
    await saveGroup("social", { ...SOCIAL_DEFAULTS, accounts: { ...SOCIAL_DEFAULTS.accounts, x: { url: "https://x.com/kn", visible: false } }, whatsappChannel: { ar: "https://whatsapp.com/channel/ar", en: "" } });
    expect(await sharing.execute()).toMatchObject({ whatsappChannel: { ar: "https://whatsapp.com/channel/ar", en: "https://whatsapp.com/channel/ar" }, xHandle: "@kn" });
  });
});

describe("GetDefaultLanguage", () => {
  it("is Arabic until the journalist picks English", async () => {
    const { defaultLanguage, saveIdentity } = frameKit();
    expect(await defaultLanguage.execute()).toBe("ar");
    await saveIdentity({ defaultLanguage: "en" });
    expect(await defaultLanguage.execute()).toBe("en");
  });
});

describe("GetBriefUsualTime (spec 06 §2.11)", () => {
  it("is 07:00 until the journalist saves another time", async () => {
    const { briefTime, saveGroup } = frameKit();
    expect(await briefTime.execute()).toBe("07:00");
    await saveGroup("brief", { usualTime: "06:30" });
    expect(await briefTime.execute()).toBe("06:30");
  });
});
