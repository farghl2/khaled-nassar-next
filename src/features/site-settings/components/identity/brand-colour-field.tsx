"use client";

import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { BRAND_COLOUR_PRESETS, brandColourVerdict, isHexColour } from "@/shared/vocabulary/brand-colour";
import { cn } from "@/shared/utils/cn";

/** Whether Save must stay off for this colour: not #RRGGBB, or under 4.5:1 (spec 08 §3.4). */
export function brandColourBlocks(colour: string): boolean {
  return !isHexColour(colour) || brandColourVerdict(colour).verdict === "blocked";
}

/** The verdict sentence under the field, e.g. "التباين 5.9:1 · مقروء". */
export function useBrandColourNote(colour: string): { text: string; tone: "ok" | "warning" | "error" } {
  const { t } = useTranslation();
  if (!isHexColour(colour)) return { text: t("settings.identity.colour.format"), tone: "error" };
  const verdict = brandColourVerdict(colour);
  const ratio = Math.min(verdict.onColour, verdict.onBackground).toFixed(1);
  if (verdict.verdict === "blocked") return { text: t("settings.identity.colour.blocked", { ratio }), tone: "error" };
  if (verdict.reason === "close_to_breaking_red") return { text: t("settings.identity.colour.nearRed", { ratio }), tone: "warning" };
  if (verdict.reason === "low_margin") return { text: t("settings.identity.colour.lowMargin", { ratio }), tone: "warning" };
  return { text: t("settings.identity.colour.ok", { ratio }), tone: "ok" };
}

/** Six preset chips and a hex input, with the contrast verdict as you type (A-SITE-03). */
export function BrandColourField({ value, onChange, error }: { value: string; onChange: (colour: string) => void; error?: string }) {
  const { t } = useTranslation();
  const note = useBrandColourNote(value);
  const tone = error ? "error" : note.tone;
  return (
    <div id="field-brandColour" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-2 rounded-lg outline-none sm:col-span-2">
      <span id="brand-colour-label" className="text-sm font-medium">
        {t("settings.identity.fields.brandColour")}
      </span>
      <div role="group" aria-labelledby="brand-colour-label" className="flex flex-wrap gap-2">
        {BRAND_COLOUR_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-pressed={value.toLowerCase() === preset}
            aria-label={preset.toUpperCase()}
            onClick={() => onChange(preset)}
            style={{ backgroundColor: preset }}
            className="grid size-11 place-items-center rounded-full border-2 border-transparent text-white outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-foreground"
          >
            {value.toLowerCase() === preset ? <Check className="size-4" aria-hidden /> : null}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <span className="size-11 shrink-0 rounded-lg border border-border" style={{ backgroundColor: isHexColour(value) ? value : "transparent" }} aria-hidden />
        <Label htmlFor="brandColour" className="sr-only">
          {t("settings.identity.colour.hex")}
        </Label>
        <Input
          id="brandColour"
          dir="ltr"
          value={value}
          maxLength={7}
          onChange={(event) => onChange(event.target.value.trim())}
          className="ltr min-h-11 max-w-40 font-mono"
          aria-invalid={tone === "error"}
          aria-describedby="brandColour-note"
        />
      </div>
      <p id="brandColour-note" aria-live="polite" className={cn("text-xs", tone === "error" ? "text-destructive" : tone === "warning" ? "text-warning" : "text-muted-foreground")}>
        {note.text}
        {error && note.tone !== "error" ? ` · ${error}` : null}
      </p>
    </div>
  );
}
