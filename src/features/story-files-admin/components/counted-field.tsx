"use client";

import { useTranslation } from "react-i18next";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";

interface CountedFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  max: number;
  error?: string;
  hint?: string;
  optional?: boolean;
  multiline?: boolean;
  ltr?: boolean;
  placeholder?: string;
  disabled?: boolean;
}

/** Label above, a character counter, the hint or error under the field (A-FORM-01). */
export function CountedField({ id, label, value, onChange, max, error, hint, optional, multiline, ltr, placeholder, disabled }: CountedFieldProps) {
  const { t } = useTranslation();
  const over = value.length > max;
  const common = {
    id,
    value,
    disabled,
    dir: ltr ? "ltr" : "auto",
    placeholder,
    className: "min-h-11 sm:min-h-9",
    "aria-invalid": Boolean(error) || over,
    "aria-describedby": `${id}-note`,
  };
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id}>
          {label} {optional ? <span className="font-normal text-muted-foreground">{t("storyFiles.optional")}</span> : null}
        </Label>
        <span className={`text-xs tabular-nums ${over ? "text-destructive" : "text-muted-foreground"}`} aria-hidden>
          {value.length} / {max}
        </span>
      </div>
      {multiline ? <Textarea {...common} rows={3} onChange={(event) => onChange(event.target.value)} /> : <Input {...common} onChange={(event) => onChange(event.target.value)} />}
      <p id={`${id}-note`} className={`text-xs ${error || over ? "text-destructive" : "text-muted-foreground"}`}>
        {error ?? (over ? t("storyFiles.form.tooLong", { max }) : hint)}
      </p>
    </div>
  );
}
