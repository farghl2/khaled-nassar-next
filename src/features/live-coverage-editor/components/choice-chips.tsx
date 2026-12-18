"use client";

import { Button } from "@/shared/components/ui/button";

interface ChoiceChipsProps<Value extends string | number> {
  id: string;
  label: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
}

/** Short choices as 44 px chips (A-FORM-01): language, banner duration, list filter. */
export function ChoiceChips<Value extends string | number>({ id, label, options, value, onChange }: ChoiceChipsProps<Value>) {
  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className="text-sm font-medium">
        {label}
      </span>
      <div role="group" aria-labelledby={`${id}-label`} className="flex flex-wrap gap-2">
        {options.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant={option.value === value ? "default" : "outline"}
            aria-pressed={option.value === value}
            className="min-h-11"
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
