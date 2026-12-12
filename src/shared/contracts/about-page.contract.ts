import { bioMissingIn, introVideoFrom, type AboutSectionKey, type IntroVideo } from "@/shared/vocabulary/about-page";
import type { InlineRunDto } from "./article-blocks.contract";
import type { FrameSocial } from "./site-frame.contract";

/** What the public About page shows in one language (spec 08 §4, GetAboutPage; R-PAGE-01). */
export type AboutPageView = {
  language: "ar" | "en";
  name: string;
  title: string;
  photo: { url: string; width: number; height: number; alt: string; focus: { x: number; y: number } } | null;
  shortBio: string;
  longBio: { type: "paragraph"; content: InlineRunDto[] }[];
  specialities: string[];
  experience: { role: string; organisation: string; fromYear: number; toYear: number | null }[];
  awards: { name: string; year: number }[];
  /** Social accounts with a link, shown in the footer and not hidden from the About page. */
  socials: FrameSocial[];
  introVideo: IntroVideo | null;
  /** Shown first in the articles section, in the saved order. */
  selectedArticleIds: string[];
  /**
   * The visible sections in the saved order, without the ones with nothing to show in this language
   * (no bio, no experience or awards). Works, reviews, request and contact are slots for specs 09 and 10.
   */
  sections: AboutSectionKey[];
  opinionStatement: string;
  /** For `Person` structured data: every account link, shown or not. */
  sameAs: string[];
};

/** The About settings as the page builder reads them (the `about` group value, AboutSettings). */
type AboutSource = {
  photoFocus: { x: number; y: number };
  photoAlt: { ar: string; en: string };
  name: { ar: string; en: string };
  title: { ar: string; en: string };
  shortBio: { ar: string; en: string };
  longBio: { ar: AboutPageView["longBio"]; en: AboutPageView["longBio"] };
  specialities: { ar: string[]; en: string[] };
  experience: { role: { ar: string; en: string }; organisation: { ar: string; en: string }; fromYear: number; toYear: number | null }[];
  awards: { name: { ar: string; en: string }; year: number }[];
  hiddenSocials: readonly string[];
  introVideoUrl: string;
  selectedArticles: { ar: string[]; en: string[] };
  sections: { key: AboutSectionKey; visible: boolean }[];
};

export type AboutPageInput = {
  about: AboutSource;
  language: "ar" | "en";
  photo: { url: string; width: number; height: number } | null;
  /** Every account with a link, in the fixed network order, with whether the footer shows it. */
  accounts: { key: string; url: string; visible: boolean }[];
  opinionStatement: string;
};

/** Does a section have anything to show in the language? Empty ones are left out so the page has no blank headings. */
function hasContent(about: AboutSource, key: AboutSectionKey, language: "ar" | "en"): boolean {
  if (key === "bio") return !bioMissingIn(about, language);
  if (key === "experience") return about.experience.length > 0 || about.awards.length > 0;
  return true;
}

/**
 * The About page for one language from the settings (spec 08 §4 GetAboutPage). Shared by the server and
 * the settings preview, so the preview shows exactly what the saved page will.
 */
export function buildAboutPageView({ about, language, photo, accounts, opinionStatement }: AboutPageInput): AboutPageView {
  const hidden = new Set(about.hiddenSocials);
  return {
    language,
    name: about.name[language],
    title: about.title[language],
    photo: photo ? { ...photo, alt: about.photoAlt[language].trim() || about.name[language], focus: about.photoFocus } : null,
    shortBio: about.shortBio[language].trim(),
    longBio: about.longBio[language].filter((paragraph) => paragraph.content.some((run) => run.text.trim() !== "")),
    specialities: about.specialities[language],
    experience: about.experience.map((item) => ({ role: item.role[language], organisation: item.organisation[language], fromYear: item.fromYear, toYear: item.toYear })),
    awards: [...about.awards].sort((a, b) => b.year - a.year).map((award) => ({ name: award.name[language], year: award.year })),
    socials: accounts.filter((account) => account.visible && !hidden.has(account.key)).map(({ key, url }) => ({ key, url })),
    introVideo: about.introVideoUrl ? introVideoFrom(about.introVideoUrl) : null,
    selectedArticleIds: about.selectedArticles[language],
    sections: about.sections.filter((section) => section.visible && hasContent(about, section.key, language)).map((section) => section.key),
    opinionStatement,
    sameAs: accounts.map((account) => account.url),
  };
}
