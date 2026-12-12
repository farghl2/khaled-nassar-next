import { MovableClock } from "@/server/platform/testing/fakes";
import { IDENTITY_DEFAULTS } from "../../domain/groups/identity";
import type { PublicMenuSection, PublicSections } from "../ports/site-settings-ports";
import { GetDefaultLanguage, GetSiteFrame, GetSiteIdentity } from "../public.use-cases";
import { FakeSettingsMedia, InMemorySettingsRepository } from "./fakes/in-memory-site-settings";

class StubSections implements PublicSections {
  constructor(private readonly rows: PublicMenuSection[]) {}
  async list() {
    return this.rows;
  }
}

function frameKit(sections: PublicMenuSection[] = []) {
  const settings = new InMemorySettingsRepository();
  const media = new FakeSettingsMedia();
  const identity = new GetSiteIdentity(settings);
  const frame = new GetSiteFrame(identity, media, new StubSections(sections), new MovableClock(new Date("2026-12-12T10:00:00Z")));
  const saveIdentity = (change: Partial<typeof IDENTITY_DEFAULTS>) =>
    settings.save({ key: "identity", value: { ...IDENTITY_DEFAULTS, ...change }, expectedVersion: 0, now: new Date(), updatedBy: "u1" });
  return { settings, media, frame, saveIdentity, defaultLanguage: new GetDefaultLanguage(identity) };
}

describe("GetSiteFrame", () => {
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
      { slug: "politics", nameAr: "سياسة", nameEn: "Politics", hasArticles: true },
      { slug: "economy", nameAr: "اقتصاد", nameEn: "Economy", hasArticles: false },
    ]);
    const sections = (await frame.execute({ language: "en" })).menu.find((item) => item.kind === "sections");
    expect(sections).toEqual({ kind: "sections", key: "sections", label: null, sections: [{ name: "Politics", href: "/en/sections/politics" }] });
  });

  it("drops Sections when no section has articles", async () => {
    const { frame } = frameKit([{ slug: "economy", nameAr: "اقتصاد", nameEn: "Economy", hasArticles: false }]);
    expect((await frame.execute({ language: "ar" })).menu.some((item) => item.kind === "sections")).toBe(false);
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
