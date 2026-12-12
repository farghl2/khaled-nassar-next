"use client";

import { saveConsent } from "@/shared/lib/consent";

/** The consent bar's two buttons: saving marks <html>, and CSS hides the bar (see consent-bar). */
export function ConsentButtons({ labels }: { labels: { accept: string; decline: string } }) {
  const button = "min-h-11 min-w-24 rounded-lg border bg-background px-4 font-semibold hover:bg-muted";
  return (
    <div className="flex gap-2">
      <button type="button" className={button} onClick={() => saveConsent("denied")}>
        {labels.decline}
      </button>
      <button type="button" className={button} onClick={() => saveConsent("granted")}>
        {labels.accept}
      </button>
    </div>
  );
}
