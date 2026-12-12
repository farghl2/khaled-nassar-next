"use client";

import { useTranslation } from "react-i18next";
import { focusFromPoint, nudgeFocus, objectPosition } from "../../lib/about";

type Focus = { x: number; y: number };

/**
 * Tap the face on the photo to set the focus point (spec 08 §8.1); arrow keys move it. The circle and
 * portrait previews show how the site crops the photo around it.
 */
export function FocusPicker({ url, value, onChange }: { url: string; value: Focus; onChange: (focus: Focus) => void }) {
  const { t } = useTranslation();
  return (
    <div id="field-photoFocus" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-2 rounded-lg outline-none sm:col-span-2">
      <span className="text-sm font-medium">{t("settings.about.fields.photoFocus")}</span>
      <p className="text-xs text-muted-foreground">{t("settings.about.focusHint")}</p>
      <div className="flex flex-wrap items-start gap-4">
        <button
          type="button"
          className="relative w-60 max-w-full overflow-hidden rounded-lg border border-border outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          aria-label={`${t("settings.about.focusLabel")} (${Math.round(value.x * 100)}%, ${Math.round(value.y * 100)}%)`}
          onClick={(event) => onChange(focusFromPoint(event.currentTarget.getBoundingClientRect(), event.clientX, event.clientY))}
          onKeyDown={(event) => {
            const next = nudgeFocus(value, event.key);
            if (!next) return;
            event.preventDefault();
            onChange(next);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- media URLs are already sized and served by the CDN. */}
          <img src={url} alt="" className="block h-auto w-full" />
          <span className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_rgba(0,0,0,0.6)]" style={{ left: `${value.x * 100}%`, top: `${value.y * 100}%` }} aria-hidden />
        </button>
        <div className="flex flex-col gap-2">
          <span className="text-xs text-muted-foreground">{t("settings.about.focusPreviews")}</span>
          <div className="flex items-end gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- a crop preview of the same media URL. */}
            <img src={url} alt="" className="size-16 rounded-full object-cover" style={{ objectPosition: objectPosition(value) }} data-testid="focus-circle" />
            {/* eslint-disable-next-line @next/next/no-img-element -- a crop preview of the same media URL. */}
            <img src={url} alt="" className="h-24 w-[72px] rounded-lg object-cover" style={{ objectPosition: objectPosition(value) }} />
          </div>
        </div>
      </div>
    </div>
  );
}
