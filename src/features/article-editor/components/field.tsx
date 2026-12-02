"use client";

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/utils/cn";

interface FieldProps {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  /** Character counter: current length and the target range (it never blocks, A-ART-12). */
  count?: { length: number; min?: number; max: number };
  children: ReactNode;
}

/** Label above, "(optional)" when not required, counter, hint or error under the field (A-FORM-01). */
export function Field({ id, label, required, hint, error, count, children }: FieldProps) {
  const { t } = useTranslation();
  const outside = count && count.length > 0 && (count.length > count.max || (count.min !== undefined && count.length < count.min));
  return (
    <div className="flex flex-col gap-1.5" data-field={id}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
          {required ? <span className="text-destructive"> *</span> : <span className="font-normal text-muted-foreground"> {t("editor.optional")}</span>}
        </label>
        {count ? (
          <span className={cn("text-xs tabular-nums", outside ? "text-warning" : "text-muted-foreground")}>
            {count.length} / {count.max}
          </span>
        ) : null}
      </div>
      {children}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
