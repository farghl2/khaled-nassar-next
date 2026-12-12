import { redirect } from "next/navigation";
import type { Language } from "@/shared/config/languages";

/** The query the frame reads to say "This article is available in Arabic only" (F-R03, spec 08 §8.4). */
export const UNAVAILABLE_PARAM = "unavailable";

/** `/en?unavailable=ar`: the home of the language asked for, with a note naming the language the content is in. */
export function homeWithNotePath(language: Language, availableIn: Language): string {
  return `/${language}?${UNAVAILABLE_PARAM}=${availableIn}`;
}

/** For content pages (specs 03 to 07) when the content exists only in the other language. */
export function redirectToHomeWithNote(language: Language, availableIn: Language): never {
  redirect(homeWithNotePath(language, availableIn));
}
