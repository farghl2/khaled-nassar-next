import i18next, { type i18n } from "i18next";
import ar from "@/shared/locales/ar.json";
import en from "@/shared/locales/en.json";
import type { Language } from "@/shared/config/languages";

export const resources = { ar: { translation: ar }, en: { translation: en } } as const;

/** Creates a ready i18next instance for one language. Used on the server (per request) and in the browser. */
export function createI18n(language: Language): i18n {
  const instance = i18next.createInstance();
  void instance.init({
    lng: language,
    fallbackLng: "ar",
    resources,
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return instance;
}
