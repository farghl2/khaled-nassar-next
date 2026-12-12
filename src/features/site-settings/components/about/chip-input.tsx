"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { ABOUT_LIMITS } from "@/shared/vocabulary/about-page";
import { addSpeciality } from "../../lib/about";

/** Specialities for one language as chips: type and press Enter to add, × to remove (spec 08 §8.1). */
export function ChipInput({ id, language, label, value, onChange }: { id: string; language: "ar" | "en"; label: string; value: readonly string[]; onChange: (list: string[]) => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const full = value.length >= ABOUT_LIMITS.specialities;
  const add = () => {
    if (text.trim() === "") return;
    onChange(addSpeciality(value, text));
    setText("");
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id} className="text-xs text-muted-foreground">
          {label}
        </Label>
        <span className="text-xs tabular-nums text-muted-foreground">{t("settings.about.specialitiesCount", { count: value.length, max: ABOUT_LIMITS.specialities })}</span>
      </div>
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
          {value.map((item) => (
            <li key={item} className="flex items-center gap-1 rounded-full bg-primary-soft ps-3 text-sm font-semibold text-primary">
              {item}
              <button type="button" className="inline-flex size-11 items-center justify-center rounded-full hover:bg-background/60" aria-label={t("settings.about.removeSpeciality", { name: item })} onClick={() => onChange(value.filter((current) => current !== item))}>
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <Input
        id={id}
        lang={language}
        dir={language === "ar" ? "rtl" : "ltr"}
        className="min-h-11"
        maxLength={ABOUT_LIMITS.speciality}
        disabled={full}
        placeholder={t("settings.about.specialityPlaceholder")}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            add();
          }
        }}
        onBlur={add}
      />
    </div>
  );
}
