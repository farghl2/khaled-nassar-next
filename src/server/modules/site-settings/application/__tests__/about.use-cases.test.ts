import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { ABOUT_DEFAULTS, type AboutValue } from "../../domain/groups/about";
import { SOCIAL_DEFAULTS } from "../../domain/groups/social";
import { InvalidYearsError, SettingsReferenceInvalidError } from "../../domain/site-settings-errors";
import { GetAboutPage, GetJournalistFacts } from "../about.use-cases";
import { actorWith, owner, siteSettingsKit, socialOnly } from "./site-settings-test-kit";

const PHOTO = "01950000-0000-7000-8000-0000000000c1";
const ARTICLE_AR = "01950000-0000-7000-8000-0000000000a1";
const ARTICLE_EN = "01950000-0000-7000-8000-0000000000a2";
const aboutOnly = actorWith(["siteAbout"], "u-about");

describe("SaveSettingsGroup for About (spec 08 §4)", () => {
  it("saves the photo as a usage with the photo role, refreshes settings:about only and passes on small-photo warnings", async () => {
    const k = siteSettingsKit();
    k.media.ready(PHOTO, ["photo_small"]);
    const view = await k.save.execute(aboutOnly, { key: "about", value: { ...ABOUT_DEFAULTS, photoMediaId: PHOTO }, version: 0 });
    expect(view.warnings).toEqual(["photo_small"]);
    expect(k.media.usage).toContainEqual({ ownerId: "00000000-0000-4000-8000-5e7700000006", role: "photo", mediaIds: [PHOTO] });
    expect(k.revalidator.tags).toEqual(["settings:about"]);
  });

  it("needs siteAbout", async () => {
    const k = siteSettingsKit();
    await expect(k.save.execute(socialOnly, { key: "about", value: ABOUT_DEFAULTS, version: 0 })).rejects.toBeInstanceOf(PermissionDeniedError);
  });

  it("stores experience newest first and refuses future years", async () => {
    const k = siteSettingsKit();
    const older = { role: { ar: "مراسل", en: "Reporter" }, organisation: { ar: "أ", en: "A" }, fromYear: 2005, toYear: 2010 };
    const current = { role: { ar: "محرر", en: "Editor" }, organisation: { ar: "ب", en: "B" }, fromYear: 2015, toYear: null };
    const view = await k.save.execute(owner, { key: "about", value: { ...ABOUT_DEFAULTS, experience: [older, current] }, version: 0 });
    expect((view.value as AboutValue).experience.map((item) => item.fromYear)).toEqual([2015, 2005]);
    await expect(k.save.execute(owner, { key: "about", value: { ...ABOUT_DEFAULTS, experience: [{ ...older, toYear: 2030 }] }, version: 1 })).rejects.toBeInstanceOf(InvalidYearsError);
  });

  it("takes selected articles only when published in the language they are listed under, and names them", async () => {
    const k = siteSettingsKit();
    k.targets.articleLabels.set(ARTICLE_AR, { title: { ar: "عنوان", en: null }, publishedIn: ["ar"] });
    k.targets.articleLabels.set(ARTICLE_EN, { title: { ar: null, en: "Title" }, publishedIn: ["en"] });

    await expect(k.save.execute(owner, { key: "about", value: { ...ABOUT_DEFAULTS, selectedArticles: { ar: [ARTICLE_EN], en: [] } }, version: 0 })).rejects.toBeInstanceOf(SettingsReferenceInvalidError);
    await expect(k.save.execute(owner, { key: "about", value: { ...ABOUT_DEFAULTS, selectedArticles: { ar: ["01950000-0000-7000-8000-0000000000ff"], en: [] } }, version: 0 })).rejects.toBeInstanceOf(SettingsReferenceInvalidError);

    const view = await k.save.execute(owner, { key: "about", value: { ...ABOUT_DEFAULTS, selectedArticles: { ar: [ARTICLE_AR], en: [ARTICLE_EN] } }, version: 0 });
    expect(view.articles).toEqual({ [ARTICLE_AR]: { title: { ar: "عنوان", en: null }, publishedIn: ["ar"] }, [ARTICLE_EN]: { title: { ar: null, en: "Title" }, publishedIn: ["en"] } });
  });

  it("other groups get no article names", async () => {
    const k = siteSettingsKit();
    expect(await k.getGroup.execute(owner, "identity")).not.toHaveProperty("articles");
  });
});

describe("GetAboutPage (spec 08 §4, §8.3)", () => {
  const filled: AboutValue = {
    ...ABOUT_DEFAULTS,
    photoMediaId: PHOTO,
    photoFocus: { x: 0.4, y: 0.2 },
    shortBio: { ar: "صحفي كويتي يغطي الشأن المحلي", en: "" },
    specialities: { ar: ["السياسة"], en: ["Politics"] },
    awards: [
      { name: { ar: "جائزة أ", en: "Award A" }, year: 2018 },
      { name: { ar: "جائزة ب", en: "Award B" }, year: 2022 },
    ],
    hiddenSocials: ["instagram"],
    introVideoUrl: "https://youtu.be/dQw4w9WgXcQ",
    selectedArticles: { ar: [ARTICLE_AR], en: [] },
    sections: [
      { key: "articles", visible: true },
      { key: "bio", visible: true },
      { key: "experience", visible: true },
      { key: "works", visible: false },
      { key: "reviews", visible: true },
      { key: "request", visible: true },
      { key: "contact", visible: true },
    ],
  };

  async function setUp() {
    const k = siteSettingsKit();
    k.media.ready(PHOTO);
    k.targets.articleLabels.set(ARTICLE_AR, { title: { ar: "عنوان", en: null }, publishedIn: ["ar"] });
    await k.save.execute(owner, { key: "about", value: filled, version: 0 });
    const accounts = { ...SOCIAL_DEFAULTS.accounts, x: { url: "https://x.com/khaled", visible: true }, instagram: { url: "https://www.instagram.com/khaled", visible: true }, tiktok: { url: "https://www.tiktok.com/@khaled", visible: false } };
    await k.save.execute(owner, { key: "social", value: { ...SOCIAL_DEFAULTS, accounts }, version: 0 });
    return { k, read: new GetAboutPage(k.settings, k.media) };
  }

  it("gives the sections in the saved order, visible only, and leaves out the bio where it is missing", async () => {
    const { read } = await setUp();
    expect((await read.execute({ language: "ar" })).sections).toEqual(["articles", "bio", "experience", "reviews", "request", "contact"]);
    expect((await read.execute({ language: "en" })).sections).toEqual(["articles", "experience", "reviews", "request", "contact"]);
  });

  it("shows accounts that are on and not hidden from About; sameAs lists every account", async () => {
    const { read } = await setUp();
    const page = await read.execute({ language: "ar" });
    expect(page.socials).toEqual([{ key: "x", url: "https://x.com/khaled" }]);
    expect(page.sameAs).toEqual(["https://x.com/khaled", "https://www.instagram.com/khaled", "https://www.tiktok.com/@khaled"]);
  });

  it("gives the photo with its focus and a fallback description, awards newest first, the video embed and the selected articles", async () => {
    const { read } = await setUp();
    const page = await read.execute({ language: "ar" });
    expect(page.photo).toMatchObject({ url: `https://media.test/${PHOTO}.webp`, alt: ABOUT_DEFAULTS.name.ar, focus: { x: 0.4, y: 0.2 } });
    expect(page.awards.map((award) => award.year)).toEqual([2022, 2018]);
    expect(page.introVideo).toMatchObject({ provider: "youtube", id: "dQw4w9WgXcQ" });
    expect(page.selectedArticleIds).toEqual([ARTICLE_AR]);
    expect(page.opinionStatement).toBe("منصة شخصية تعبّر عن رأي صاحبها");
  });

  it("hides the experience section with no experience and no awards", async () => {
    const k = siteSettingsKit();
    const page = await new GetAboutPage(k.settings, k.media).execute({ language: "ar" });
    expect(page.sections).toEqual(["works", "reviews", "request", "articles", "contact"]);
    expect(page.photo).toBeNull();
  });
});

describe("GetJournalistFacts", () => {
  it("reads the journalist from the About settings, with the photo URL", async () => {
    const k = siteSettingsKit();
    k.media.ready(PHOTO);
    await k.save.execute(owner, { key: "about", value: { ...ABOUT_DEFAULTS, title: { ar: "رئيس تحرير", en: "Editor in chief" }, photoMediaId: PHOTO }, version: 0 });
    expect(await new GetJournalistFacts(k.settings, k.media).facts()).toMatchObject({ jobTitle: { ar: "رئيس تحرير", en: "Editor in chief" }, photoUrl: `https://media.test/${PHOTO}.webp` });
  });
});
