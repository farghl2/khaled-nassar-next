"use client";

import { useTranslation } from "react-i18next";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";

interface CountedFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  max: number;
  hint?: string;
  optional?: boolean;
  placeholder?: string;
  disabled?: boolean;
  dir: "rtl" | "ltr";
}

/** Label above, a character counter, the hint or "too long" under the field (A-FORM-01). */
export function CountedField({ id, label, value, onChange, max, hint, optional, placeholder, disabled, dir }: CountedFieldProps) {
  const { t } = useTranslation();
  const over = value.length > max;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id}>
          {label} {optional ? <span className="font-normal text-muted-foreground">{t("briefEditor.optional")}</span> : null}
        </Label>
        <span className={`text-xs tabular-nums ${over ? "text-destructive" : "text-muted-foreground"}`} aria-hidden>
          {value.length} / {max}
        </span>
      </div>
      <Textarea
        id={id}
        value={value}
        dir={dir}
        rows={2}
        disabled={disabled}
        placeholder={placeholder}
        aria-invalid={over}
        aria-describedby={`${id}-note`}
        className="min-h-11"
        onChange={(event) => onChange(event.target.value)}
      />
      <p id={`${id}-note`} className={`text-xs ${over ? "text-destructive" : "text-muted-foreground"}`}>
        {over ? t("briefEditor.tooLong", { max }) : hint}
      </p>
    </div>
  );
}
