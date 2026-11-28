"use client";

import { useMemo, type ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { createI18n } from "@/shared/i18n/create-i18n";
import type { Language } from "@/shared/config/languages";

/** Gives client components `useTranslation()` in the page language. */
export function I18nProvider({ language, children }: { language: Language; children: ReactNode }) {
  const instance = useMemo(() => createI18n(language), [language]);
  return <I18nextProvider i18n={instance}>{children}</I18nextProvider>;
}
