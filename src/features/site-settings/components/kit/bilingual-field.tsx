"use client";

import { useTranslation } from "react-i18next";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/utils/cn";

type Bilingual = { ar: string; en: string };

interface BilingualFieldProps {
  /** The value's field name; the wrapper gets `field-{id}` so search results can point at it. */
  id: string;
  label: string;
  value: Bilingual;
  onChange: (value: Bilingual) => void;
  max: number;
  /** A counter below this length (but not empty) is shown as a warning, e.g. a description under 120. */
  recommendedMin?: number;
  optional?: boolean;
  multiline?: boolean;
  rows?: number;
  error?: string;
  hint?: string;
}

/**
 * Arabic and English side by side on desktop, stacked on phones, each with its direction and a counter
 * (spec 08 §8.1). One error and one hint for the pair, as the server reports errors per field.
 */
export function BilingualField({ id, label, value, onChange, max, recommendedMin, optional, multiline, rows = 3, error, hint }: BilingualFieldProps) {
  const { t } = useTranslation();
  const noteId = `${id}-note`;
  return (
    <fieldset id={`field-${id}`} tabIndex={-1} className="flex scroll-mt-28 flex-col gap-2 rounded-lg outline-none sm:col-span-2" aria-describedby={error || hint ? noteId : undefined}>
      {/* The prototype labels each box "Label · عربي"; the group name stays for screen readers. */}
      <legend className="sr-only">{label}</legend>
      <div className="grid gap-3 lg:grid-cols-2">
        {(["ar", "en"] as const).map((language) => {
          const text = value[language];
          const over = text.length > max;
          const short = recommendedMin !== undefined && text.length > 0 && text.length < recommendedMin;
          const inputId = `${id}-${language}`;
          const common = {
            id: inputId,
            value: text,
            dir: language === "ar" ? "rtl" : "ltr",
            lang: language,
            className: "min-h-11",
            "aria-invalid": Boolean(error) || over,
            "aria-describedby": error || hint ? noteId : undefined,
            onChange: (event: { target: { value: string } }) => onChange({ ...value, [language]: event.target.value }),
          };
          return (
            <div key={language} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor={inputId} className="text-sm font-semibold">
                  {label} · {t(`settings.form.languages.${language}`)}{" "}
                  {optional ? <span className="font-normal text-muted-foreground">{t("settings.form.optional")}</span> : null}
                </Label>
                <span className={cn("text-xs tabular-nums", over ? "text-destructive" : short ? "text-warning" : "text-muted-foreground")} aria-hidden>
                  {text.length} / {max}
                </span>
              </div>
              {multiline ? <Textarea {...common} rows={rows} /> : <Input {...common} />}
            </div>
          );
        })}
      </div>
      {error || hint ? (
        <p id={noteId} className={cn("text-xs", error ? "text-destructive" : "text-muted-foreground")}>
          {error ?? hint}
        </p>
      ) : null}
    </fieldset>
  );
}
