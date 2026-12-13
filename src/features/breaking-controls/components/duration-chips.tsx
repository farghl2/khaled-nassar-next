"use client";

import { useTranslation } from "react-i18next";
import { BREAKING_DURATION_HOURS, type BreakingDurationHours } from "@/shared/contracts/breaking.contract";

interface DurationChipsProps {
  id: string;
  label: string;
  value: BreakingDurationHours | null;
  onChange: (hours: BreakingDurationHours) => void;
  disabled?: boolean;
}

/** 1 / 3 / 6 / 12 / 24 hours as 44 px chips (A-FORM-01: a few choices are chips, not a select). */
export function DurationChips({ id, label, value, onChange, disabled }: DurationChipsProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className="text-sm font-medium">
        {label}
      </span>
      <div role="group" aria-labelledby={`${id}-label`} className="flex flex-wrap gap-2">
        {BREAKING_DURATION_HOURS.map((hours) => (
          <button
            key={hours}
            type="button"
            disabled={disabled}
            aria-pressed={hours === value}
            onClick={() => onChange(hours)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-card px-3.5 text-sm font-semibold outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50 aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-primary"
          >
            {t(`breaking.durations.h${hours}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
