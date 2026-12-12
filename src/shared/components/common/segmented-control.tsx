"use client";

import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

interface SegmentedControlProps<Value extends string> {
  label: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
  className?: string;
}

/** One choice out of a few, joined in one bordered strip (the prototype's "seg"), e.g. a status filter. */
export function SegmentedControl<Value extends string>({ label, options, value, onChange, className }: SegmentedControlProps<Value>) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex max-w-full overflow-x-auto rounded-[10px] border border-border bg-card", className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="min-h-11 shrink-0 px-3 text-[0.82rem] font-semibold whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:bg-primary-soft aria-pressed:text-primary sm:min-h-[38px]"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** A rounded on/off filter next to a segmented control (the prototype's "chip"). */
export function FilterChip({ pressed, onClick, children, className }: { pressed: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "min-h-11 shrink-0 rounded-full border border-border bg-card px-3 text-[0.85rem] font-semibold whitespace-nowrap outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-primary sm:min-h-9",
        className,
      )}
    >
      {children}
    </button>
  );
}
