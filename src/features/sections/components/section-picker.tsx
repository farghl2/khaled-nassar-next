"use client";

import { useTranslation } from "react-i18next";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useSections } from "../hooks/use-sections";

interface SectionPickerProps {
  id: string;
  value: string | null;
  onChange: (sectionId: string) => void;
  error?: string;
}

/**
 * The article editor's section field (spec 04 §8, for spec 03): chips for 5 sections or fewer,
 * a select above that (A-FORM-01).
 */
export function SectionPicker({ id, value, onChange, error }: SectionPickerProps) {
  const { t, i18n } = useTranslation();
  const { data: sections, isPending } = useSections();
  const name = (section: { nameAr: string; nameEn: string }) => (i18n.language === "en" ? section.nameEn : section.nameAr);

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} id={`${id}-label`}>{t("taxonomy.sections.picker.label")}</Label>
      {isPending ? (
        <Skeleton className="h-11 w-full" />
      ) : !sections?.length ? (
        <p className="text-sm text-muted-foreground">{t("taxonomy.sections.picker.empty")}</p>
      ) : sections.length <= 5 ? (
        <div id={id} role="radiogroup" aria-labelledby={`${id}-label`} className="flex flex-wrap gap-2">
          {sections.map((section) => (
            <button
              key={section.id}
              type="button"
              role="radio"
              aria-checked={value === section.id}
              onClick={() => onChange(section.id)}
              className="min-h-11 rounded-full border border-border px-4 text-sm aria-checked:border-primary aria-checked:bg-primary-soft aria-checked:font-semibold aria-checked:text-primary"
            >
              {name(section)}
            </button>
          ))}
        </div>
      ) : (
        <Select value={value ?? undefined} onValueChange={onChange}>
          <SelectTrigger id={id} className="min-h-11 w-full">
            <SelectValue placeholder={t("placeholders.select", { field: t("taxonomy.sections.picker.label") })} />
          </SelectTrigger>
          <SelectContent>
            {sections.map((section) => (
              <SelectItem key={section.id} value={section.id}>
                {name(section)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
