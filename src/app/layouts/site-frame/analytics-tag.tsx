"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  CONSENT_DEFAULT,
  consentUpdate,
  gtagScriptUrl,
  isStaffDevice,
  languageSwitchEvent,
  pageViewEvent,
  parseReaderEvent,
  READER_EVENT_ATTRIBUTE,
  READER_EVENT_ON_SHOW_ATTRIBUTE,
  shouldLoadAnalytics,
  takePageAnalytics,
} from "@/shared/lib/analytics";
import { CONSENT_EVENT, readConsent, type ConsentChoice } from "@/shared/lib/consent";

type Gtag = (...args: unknown[]) => void;
type GtagWindow = Window & { dataLayer?: unknown[]; gtag?: Gtag };

/** The language of the tab's last page, for `language_switch`. */
const LAST_LANGUAGE_KEY = "kn_last_language";

function rememberLanguage(language: "ar" | "en"): string | null {
  try {
    const previous = window.sessionStorage.getItem(LAST_LANGUAGE_KEY);
    window.sessionStorage.setItem(LAST_LANGUAGE_KEY, language);
    return previous;
  } catch {
    return null;
  }
}

/** Loads the tag once the page has loaded and the browser is idle, so it never delays the content (R-UX-02). */
function afterContent(load: () => void): () => void {
  let idle: number | undefined;
  let timer: number | undefined;
  const schedule = () => {
    if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(load, { timeout: 3_000 });
    else timer = window.setTimeout(load, 1_000);
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  return () => {
    window.removeEventListener("load", schedule);
    if (idle !== undefined) window.cancelIdleCallback(idle);
    if (timer !== undefined) window.clearTimeout(timer);
  };
}

/**
 * The GA4 tag (T-GA-01, spec 08 §8.3) without a third-party package: Consent Mode denied before the tag,
 * the reader's choice applied as soon as it is known, no tag on a staff device (§2.16), and a page view on
 * every navigation with the page's T-GA-01 parameters.
 */
export function AnalyticsTag({ measurementId, language }: { measurementId: string | null; language: "ar" | "en" }) {
  const pathname = usePathname();
  const ready = useRef(false);

  useEffect(() => {
    if (!shouldLoadAnalytics(measurementId, isStaffDevice())) return;
    const page = window as GtagWindow;
    page.dataLayer = page.dataLayer ?? [];
    // gtag.js reads `arguments` objects from the data layer, not arrays.
    page.gtag =
      page.gtag ??
      function gtag() {
        // eslint-disable-next-line prefer-rest-params
        page.dataLayer!.push(arguments);
      };
    const gtag = page.gtag;
    gtag("consent", "default", { ...CONSENT_DEFAULT, wait_for_update: 500 });
    const stored = readConsent();
    if (stored) gtag("consent", "update", consentUpdate(stored));
    gtag("js", new Date());
    gtag("config", measurementId, { send_page_view: false });
    ready.current = true;

    const onConsent = (event: Event) => gtag("consent", "update", consentUpdate((event as CustomEvent<ConsentChoice>).detail));
    window.addEventListener(CONSENT_EVENT, onConsent);
    // Server-rendered links carry their reader event in an attribute (see READER_EVENT_ATTRIBUTE).
    const onClick = (event: MouseEvent) => {
      const marked = event.target instanceof Element ? event.target.closest(`[${READER_EVENT_ATTRIBUTE}]`) : null;
      const readerEvent = parseReaderEvent(marked?.getAttribute(READER_EVENT_ATTRIBUTE));
      if (readerEvent) gtag("event", readerEvent.name, readerEvent.params);
    };
    document.addEventListener("click", onClick, { capture: true });
    const cancel = afterContent(() => {
      if (document.querySelector("script[data-gtag]")) return;
      const script = document.createElement("script");
      script.async = true;
      script.src = gtagScriptUrl(measurementId);
      script.dataset.gtag = "";
      document.head.appendChild(script);
    });
    return () => {
      window.removeEventListener(CONSENT_EVENT, onConsent);
      document.removeEventListener("click", onClick, { capture: true });
      cancel();
    };
  }, [measurementId]);

  // One page view per page, also on client navigation; after the page has set its parameters.
  useEffect(() => {
    if (!shouldLoadAnalytics(measurementId, isStaffDevice())) return;
    const timer = window.setTimeout(() => {
      const gtag = (window as GtagWindow).gtag;
      if (!ready.current || !gtag) return;
      const page = takePageAnalytics();
      gtag("event", "page_view", pageViewEvent({ location: window.location.href, title: document.title, language, page }));
      const switched = languageSwitchEvent(rememberLanguage(language), language, page.has_translation);
      if (switched) gtag("event", switched.name, switched.params);
      for (const element of document.querySelectorAll(`[${READER_EVENT_ON_SHOW_ATTRIBUTE}]`)) {
        const shown = parseReaderEvent(element.getAttribute(READER_EVENT_ON_SHOW_ATTRIBUTE));
        if (shown) gtag("event", shown.name, shown.params);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [measurementId, pathname, language]);

  return null;
}
