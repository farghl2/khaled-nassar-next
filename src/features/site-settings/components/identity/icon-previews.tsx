"use client";

import { useTranslation } from "react-i18next";

/** The site icon as the browser tab (16, 32 px) and the phone home screen (180 px) will show it. */
export function IconPreviews({ logoUrl, letterMark, colour }: { logoUrl: string | null; letterMark: string; colour: string }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-2 sm:col-span-2">
      <span className="text-sm font-medium">{t("settings.identity.icons.title")}</span>
      <div className="flex flex-wrap items-end gap-4" aria-hidden>
        {[16, 32, 180].map((size) => (
          <span key={size} className="flex flex-col items-center gap-1">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- a fixed-size preview of the uploaded logo.
              <img src={logoUrl} alt="" width={size} height={size} className="rounded-[22%] object-contain" style={{ width: size, height: size }} />
            ) : (
              <span className="grid place-items-center rounded-[22%] font-display font-bold text-white" style={{ width: size, height: size, backgroundColor: colour, fontSize: size * 0.55 }}>
                {letterMark}
              </span>
            )}
            <span className="text-xs text-muted-foreground tabular-nums">{size}px</span>
          </span>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{t("settings.identity.icons.hint")}</p>
    </div>
  );
}
