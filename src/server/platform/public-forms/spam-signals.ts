/**
 * Spam signals of the contact form (spec 09 §3.6 check 10). A message that trips one is saved under the
 * "Spam" filter instead of being dropped, so a real reader who pastes links is never lost.
 */
const LINK = /\bhttps?:\/\/\S+|\bwww\.\S+/gi;
const ARABIC_LETTER = /[؀-ۿ]/;
const MAX_LINKS = 3;

export function countLinks(text: string): number {
  return text.match(LINK)?.length ?? 0;
}

export function looksLikeSpam(message: string, pageLanguage: "ar" | "en"): boolean {
  const links = message.match(LINK) ?? [];
  if (links.length > MAX_LINKS) return true;
  const linkCharacters = links.reduce((sum, link) => sum + link.length, 0);
  const visible = message.replace(/\s+/g, "").length;
  // Mostly links: more than half of what was typed is addresses.
  if (links.length > 0 && visible > 0 && linkCharacters / visible > 0.5) return true;
  // On the Arabic page, Latin-only text with links is the usual shape of bulk spam.
  if (pageLanguage === "ar" && links.length >= 2 && !ARABIC_LETTER.test(message)) return true;
  return false;
}

/** The text compared for double sends: case, spaces and diacritics don't make a message different. */
export function duplicateKeyText(parts: readonly string[]): string {
  return parts
    .join("\n")
    .normalize("NFC")
    .replace(/[ً-ٰٟ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
