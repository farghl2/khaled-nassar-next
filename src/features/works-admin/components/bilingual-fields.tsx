"use client";

import { useTranslation } from "react-i18next";
import { TextField } from "@/shared/components/common/form-fields";

/**
 * One text in Arabic and English, side by side from tablets (spec 10 §3: each language optional, the book's
 * own language required for title and author). Errors come keyed "title-ar".
 */
export function BilingualFields({ field, label, values, onChange, errors, required = [], multiline }: { field: string; label: string; values: { ar: string; en: string }; onChange: (language: "ar" | "en", value: string) => void; errors: Record<string, string>; required?: readonly ("ar" | "en")[]; multiline?: boolean }) {
  const { t } = useTranslation();
  return (
    <>
      {(["ar", "en"] as const).map((language) => {
        const error = errors[`${field}-${language}`] ?? errors[field];
        return (
        <div key={language} lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
          <TextField
            id={`work-${field}-${language}`}
            label={`${label} · ${t(`worksAdmin.languages.${language}`)}`}
            value={values[language]}
            onChange={(value) => onChange(language, value)}
            {...(error ? { error } : {})}
            optional={!required.includes(language)}
            {...(multiline ? { multiline } : {})}
          />
        </div>
        );
      })}
    </>
  );
}
