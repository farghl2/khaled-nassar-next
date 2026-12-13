import type { BriefDate } from "./brief-date";
import type { BriefItemProps } from "./brief-item";
import type { Language } from "./daily-brief";

const ARABIC_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const ENGLISH_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const WORDS = {
  ar: { title: "موجز اليوم", whyItMatters: "ليش يهمك؟", fullBrief: "الموجز كامل:" },
  en: { title: "Today's brief", whyItMatters: "Why it matters:", fullBrief: "Full brief:" },
} as const;

/** "27 نوفمبر 2026" / "Nov 27, 2026": the Languages table of the user stories (R-LANG-04), Latin digits. */
export function formatBriefDate(date: BriefDate, language: Language): string {
  const [year, month, day] = date.value.split("-").map(Number) as [number, number, number];
  return language === "ar" ? `${day} ${ARABIC_MONTHS[month - 1]} ${year}` : `${ENGLISH_MONTHS[month - 1]} ${day}, ${year}`;
}

/**
 * The text the journalist pastes into the WhatsApp channel (spec 06 §3.1): the title with the date,
 * each item's "What happened" in bold and its "Why it matters", then the brief's link with UTM tags.
 * "My take" stays on the page.
 */
export function briefWhatsAppText(input: { language: Language; briefDate: BriefDate; items: readonly BriefItemProps[]; publicUrl: string }): string {
  const words = WORDS[input.language];
  const link = `${input.publicUrl}?utm_source=whatsapp&utm_medium=channel&utm_campaign=brief`;
  const items = [...input.items]
    .sort((a, b) => a.position - b.position)
    .map((item, index) => `${index + 1}. *${item.whatHappened}*\n${words.whyItMatters} ${item.whyItMatters}`);
  return [`*${words.title} · ${formatBriefDate(input.briefDate, input.language)}*`, ...items, `${words.fullBrief} ${link}`].join("\n\n");
}
