/**
 * The About page's parts and limits (spec 08 §3.1, `about` group), shared so the form checks the same
 * limits the server enforces and the public page embeds the same video the server accepted.
 */

/** Sections of the About page, in their default order. Works, reviews and request are spec 10's; contact is spec 09's. */
export const ABOUT_SECTIONS = ["bio", "experience", "works", "reviews", "request", "articles", "contact"] as const;
export type AboutSectionKey = (typeof ABOUT_SECTIONS)[number];

export const ABOUT_LIMITS = {
  name: 80,
  title: 80,
  photoAlt: 200,
  shortBio: 300,
  specialities: 12,
  speciality: 40,
  experience: 30,
  awards: 30,
  /** Selected articles per language. */
  selectedArticles: 6,
  /** Characters of the long bio per language, all paragraphs together. */
  longBio: 10_000,
} as const;

export type IntroVideo = { provider: "youtube" | "vimeo"; id: string; embedUrl: string; watchUrl: string };

const YOUTUBE_HOSTS = ["youtube.com", "youtu.be"];
const VIMEO_HOSTS = ["vimeo.com", "player.vimeo.com"];
const hostOf = (url: URL) => url.hostname.toLowerCase().replace(/^(www|m)\./, "");

/** Is the link on YouTube or Vimeo, the only hosts the intro video may use (spec 08 §3.1)? */
export function isAllowedVideoHost(link: string): boolean {
  try {
    const url = new URL(link);
    return url.protocol === "https:" && [...YOUTUBE_HOSTS, ...VIMEO_HOSTS].includes(hostOf(url));
  } catch {
    return false;
  }
}

/**
 * The embed for an intro video link, or null when the link isn't a YouTube or Vimeo video. The page
 * loads the embed only after the reader taps play, so no third-party code runs before that (R-UX-02).
 */
export function introVideoFrom(link: string): IntroVideo | null {
  if (!isAllowedVideoHost(link)) return null;
  const url = new URL(link);
  const host = hostOf(url);
  if (YOUTUBE_HOSTS.includes(host)) {
    const id = host === "youtu.be" ? url.pathname.slice(1) : url.pathname.startsWith("/shorts/") || url.pathname.startsWith("/embed/") ? url.pathname.split("/")[2] : url.searchParams.get("v");
    if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
    return { provider: "youtube", id, embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`, watchUrl: `https://www.youtube.com/watch?v=${id}` };
  }
  const id = url.pathname.split("/").filter(Boolean).find((part) => /^\d{5,12}$/.test(part));
  if (!id) return null;
  return { provider: "vimeo", id, embedUrl: `https://player.vimeo.com/video/${id}?autoplay=1&dnt=1`, watchUrl: `https://vimeo.com/${id}` };
}

type BioText = { ar: string; en: string };
type BioParagraphs = { ar: readonly { content: readonly { text: string }[] }[]; en: readonly { content: readonly { text: string }[] }[] };

/** True when the bio has no words in the language: the page hides the section, the hub flags it (F-J30). */
export function bioMissingIn(value: { shortBio: BioText; longBio: BioParagraphs }, language: "ar" | "en"): boolean {
  const longText = value.longBio[language].flatMap((paragraph) => paragraph.content.map((run) => run.text)).join("");
  return value.shortBio[language].trim() === "" && longText.trim() === "";
}
