/**
 * The GA tag's spec 11 extras, loaded with a dynamic import only once GA runs (no Measurement ID, no code):
 * `language_switch`, events marked on server markup with READER_EVENT_ON_SHOW_ATTRIBUTE (sent with the page
 * view) and READER_EVENT_ATTRIBUTE (sent on click).
 */
import type { PageAnalytics } from "./analytics";
import { languageSwitchEvent, parseReaderEvent, READER_EVENT_ATTRIBUTE, READER_EVENT_ON_SHOW_ATTRIBUTE } from "./reader-events";

type Gtag = (...args: unknown[]) => void;

/** The language of the tab's last page, for `language_switch`. */
const LAST_LANGUAGE_KEY = "kn_last_language";
let listening = false;

function rememberLanguage(language: "ar" | "en"): string | null {
  try {
    const previous = window.sessionStorage.getItem(LAST_LANGUAGE_KEY);
    window.sessionStorage.setItem(LAST_LANGUAGE_KEY, language);
    return previous;
  } catch {
    return null;
  }
}

/** Runs after each page view. */
export function afterPageView(gtag: Gtag, language: "ar" | "en", page: PageAnalytics): void {
  const switched = languageSwitchEvent(rememberLanguage(language), language, page.has_translation);
  if (switched) gtag("event", switched.name, switched.params);
  for (const element of document.querySelectorAll(`[${READER_EVENT_ON_SHOW_ATTRIBUTE}]`)) {
    const shown = parseReaderEvent(element.getAttribute(READER_EVENT_ON_SHOW_ATTRIBUTE));
    if (shown) gtag("event", shown.name, shown.params);
  }
  if (listening) return;
  listening = true;
  document.addEventListener(
    "click",
    (event) => {
      const marked = event.target instanceof Element ? event.target.closest(`[${READER_EVENT_ATTRIBUTE}]`) : null;
      const readerEvent = parseReaderEvent(marked?.getAttribute(READER_EVENT_ATTRIBUTE));
      if (readerEvent) gtag("event", readerEvent.name, readerEvent.params);
    },
    { capture: true },
  );
}
