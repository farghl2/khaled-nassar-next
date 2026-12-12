import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { ABOUT_SECTIONS, bioMissingIn, introVideoFrom, type AboutSectionKey } from "@/shared/vocabulary/about-page";

export { bioMissingIn };
import { SOCIAL_NETWORKS, type SocialNetwork } from "@/shared/vocabulary/social-accounts";
import { JOURNALIST_DEFAULTS } from "../journalist-defaults";
import type { Bilingual, SettingsGroup } from "../settings-group";
import { InvalidYearsError, VideoHostNotAllowedError } from "../site-settings-errors";

/** Inline text of the long bio: bold and links only (spec 08 §2.9). */
export type BioRun = { text: string; marks?: ("bold" | "italic")[]; link?: string };
/** The long bio is paragraphs of the article block format (one editor, one renderer, §2.9). */
export type BioParagraph = { type: "paragraph"; content: BioRun[] };

export type Experience = { role: Bilingual; organisation: Bilingual; fromYear: number; toYear: number | null };
export type Award = { name: Bilingual; year: number };
export type AboutSection = { key: AboutSectionKey; visible: boolean };
export type PerLanguage<Item> = { ar: Item[]; en: Item[] };

/** Everything the About page shows (A-SITE-02, R-PAGE-01). */
export type AboutValue = {
  photoMediaId: string | null;
  /** Where the face is, 0 to 1 from the top start corner: circle and portrait crops keep it in view. */
  photoFocus: { x: number; y: number };
  photoAlt: Bilingual;
  name: Bilingual;
  title: Bilingual;
  shortBio: Bilingual;
  longBio: PerLanguage<BioParagraph>;
  specialities: PerLanguage<string>;
  /** Stored newest first: current roles (no end year) first, then by start year. */
  experience: Experience[];
  awards: Award[];
  /** Social accounts not shown on the About page (they still show in the footer). */
  hiddenSocials: SocialNetwork[];
  /** "" when there is none. */
  introVideoUrl: string;
  /** Article ids shown first, per language. */
  selectedArticles: PerLanguage<string>;
  sections: AboutSection[];
};

/** Who writes the site until the journalist fills the About settings (spec 08 §6). */
export const ABOUT_DEFAULTS: AboutValue = {
  photoMediaId: null,
  photoFocus: { x: 0.5, y: 0.3 },
  photoAlt: { ar: "", en: "" },
  name: JOURNALIST_DEFAULTS.name,
  title: JOURNALIST_DEFAULTS.jobTitle,
  shortBio: { ar: "", en: "" },
  longBio: { ar: [], en: [] },
  specialities: { ar: [], en: [] },
  experience: [],
  awards: [],
  hiddenSocials: [],
  introVideoUrl: "",
  selectedArticles: { ar: [], en: [] },
  sections: ABOUT_SECTIONS.map((key) => ({ key, visible: true })),
};

const isSectionKey = (key: unknown): key is AboutSectionKey => (ABOUT_SECTIONS as readonly unknown[]).includes(key);
const isNetwork = (key: unknown): key is SocialNetwork => (SOCIAL_NETWORKS as readonly unknown[]).includes(key);

/** Newest first: roles still held first, then the latest start (spec 08 §3.1). */
export function experienceNewestFirst(experience: readonly Experience[]): Experience[] {
  return [...experience].sort((a, b) => {
    if ((a.toYear === null) !== (b.toYear === null)) return a.toYear === null ? -1 : 1;
    return b.fromYear - a.fromYear || (b.toYear ?? 0) - (a.toYear ?? 0);
  });
}

export const aboutGroup: SettingsGroup<AboutValue> = {
  key: "about",
  permission: "siteAbout",
  tags: [CACHE_TAGS.settings("about")],
  defaults: ABOUT_DEFAULTS,
  mediaOwnerId: "00000000-0000-4000-8000-5e7700000006",
  mediaFields: [{ field: "photoMediaId", role: "photo" }],
  check(value, { now }) {
    const thisYear = now.getUTCFullYear();
    for (const item of value.experience) {
      if (item.fromYear > thisYear || (item.toYear !== null && (item.toYear < item.fromYear || item.toYear > thisYear))) throw new InvalidYearsError("experience");
    }
    if (value.awards.some((award) => award.year > thisYear)) throw new InvalidYearsError("awards");
    if (value.introVideoUrl !== "" && introVideoFrom(value.introVideoUrl) === null) throw new VideoHostNotAllowedError();
  },
  tidy: (value) => ({ ...value, experience: experienceNewestFirst(value.experience) }),
  /** Sections dropped from the code are removed, new ones added at the end hidden; unknown networks dropped. */
  normalise(value) {
    const seen = new Set<AboutSectionKey>();
    const kept: AboutSection[] = [];
    for (const section of Array.isArray(value.sections) ? value.sections : []) {
      if (!isSectionKey(section?.key) || seen.has(section.key)) continue;
      seen.add(section.key);
      kept.push({ key: section.key, visible: section.visible === true });
    }
    const sections = [...kept, ...ABOUT_SECTIONS.filter((key) => !seen.has(key)).map((key) => ({ key, visible: false }))];
    const hiddenSocials = (Array.isArray(value.hiddenSocials) ? value.hiddenSocials : []).filter(isNetwork);
    return { ...value, sections, hiddenSocials };
  },
  references: (value) => ({ field: "selectedArticles", sectionIds: [], pageIds: [], articleIds: value.selectedArticles }),
  summary: (value) => ({
    sectionsShown: value.sections.filter((section) => section.visible).length,
    sectionsTotal: value.sections.length,
    hasPhoto: value.photoMediaId !== null,
    bioMissingIn: (["ar", "en"] as const).filter((language) => bioMissingIn(value, language)),
  }),
  fieldLabels: {
    photoMediaId: { ar: "الصورة", en: "Photo" },
    photoFocus: { ar: "مركز الصورة", en: "Photo focus" },
    photoAlt: { ar: "وصف الصورة", en: "Photo description" },
    name: { ar: "الاسم", en: "Name" },
    title: { ar: "المسمى", en: "Title" },
    shortBio: { ar: "النبذة القصيرة", en: "Short bio" },
    longBio: { ar: "السيرة", en: "Bio" },
    specialities: { ar: "التخصصات", en: "Specialities" },
    experience: { ar: "الخبرات", en: "Experience" },
    awards: { ar: "الجوائز", en: "Awards" },
    hiddenSocials: { ar: "الحسابات الظاهرة", en: "Accounts shown" },
    introVideoUrl: { ar: "فيديو تعريفي", en: "Intro video" },
    selectedArticles: { ar: "مقالات مختارة", en: "Selected articles" },
    sections: { ar: "أقسام الصفحة", en: "Page sections" },
  },
};
