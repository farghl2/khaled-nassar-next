"use client";

import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

interface ChoiceChipsProps<Value extends string> {
  id: string;
  label: string;
  options: readonly { value: Value; label: ReactNode; ariaLabel?: string; style?: React.CSSProperties }[];
  value: Value;
  onChange: (value: Value) => void;
  hint?: string;
  className?: string;
}

/** One choice out of a few as 44 px chips (A-FORM-01: 2 to 5 choices are chips, not a select). */
export function ChoiceChips<Value extends string>({ id, label, options, value, onChange, hint, className }: ChoiceChipsProps<Value>) {
  return (
    <div id={`field-${id}`} tabIndex={-1} className={cn("flex scroll-mt-28 flex-col gap-1.5 rounded-lg outline-none", className)}>
      <span id={`${id}-label`} className="text-sm font-medium">
        {label}
      </span>
      <div role="group" aria-labelledby={`${id}-label`} className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            aria-label={option.ariaLabel}
            onClick={() => onChange(option.value)}
            style={option.style}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm font-semibold outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-primary"
          >
            {option.label}
          </button>
        ))}
      </div>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
