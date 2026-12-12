"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Language } from "@/shared/config/languages";
import { LANGUAGE_COOKIE, languageCookie } from "@/shared/routing/language-choice";

const SHOWN_KEY = "kn-language-suggested";

type Props = { language: Language; defaultLanguage: Language; other: Language; labels: { text: string; switch: string; dismiss: string } };

/**
 * Whether this device may still get the suggestion: no saved language, not suggested before, and the
 * browser prefers `other`. Decided once per page load, so marking it shown doesn't hide it straight away.
 */
const decided = new Map<Language, boolean>();
function mayHaveSuggestion(other: Language): boolean {
  let answer = decided.get(other);
  if (answer === undefined) {
    try {
      answer =
        !document.cookie.split("; ").some((part) => part.startsWith(`${LANGUAGE_COOKIE}=`)) &&
        window.localStorage.getItem(SHOWN_KEY) === null &&
        navigator.languages.some((tag) => tag.toLowerCase().startsWith(other));
    } catch {
      answer = false;
    }
    decided.set(other, answer);
  }
  return answer;
}

const noSubscription = () => () => {};

/**
 * "Read in English?" (R-LANG-02, spec 08 §8.3): on the default language's home, when the browser prefers
 * the other language and the reader hasn't chosen. Shown once: it never comes back after this visit.
 */
export function LanguageSuggestion({ language, defaultLanguage, other, labels }: Props) {
  const pathname = usePathname();
  const eligible = useSyncExternalStore(noSubscription, () => mayHaveSuggestion(other), () => false);
  const [dismissed, setDismissed] = useState(false);
  const visible = eligible && !dismissed && language === defaultLanguage && pathname === `/${language}`;

  useEffect(() => {
    if (!visible) return;
    try {
      window.localStorage.setItem(SHOWN_KEY, "1");
    } catch {
      // Storage blocked: it may show again on a later visit.
    }
  }, [visible]);

  if (!visible) return null;
  return (
    <div lang={other} dir={other === "ar" ? "rtl" : "ltr"} role="region" aria-label={labels.text} className="border-b bg-primary-soft">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-1">
        <p className="me-auto font-medium">{labels.text}</p>
        <Link href={`/${other}`} hrefLang={other} onClick={() => (document.cookie = languageCookie(other))} className="flex min-h-11 items-center rounded-lg px-4 font-semibold text-primary hover:bg-background">
          {labels.switch}
        </Link>
        <button type="button" onClick={() => setDismissed(true)} className="min-h-11 rounded-lg px-4 hover:bg-background">
          {labels.dismiss}
        </button>
      </div>
    </div>
  );
}
