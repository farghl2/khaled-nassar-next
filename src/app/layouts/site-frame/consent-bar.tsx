"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { CONSENT_EVENT, readConsent, saveConsent } from "@/shared/lib/consent";

type Labels = { text: string; accept: string; decline: string; privacy: string; label: string };

function subscribe(onChange: () => void) {
  window.addEventListener(CONSENT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CONSENT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Undecided readers only; on the server nothing is known, so the bar appears after hydration. */
const undecided = () => readConsent() === null;

/**
 * Analytics consent (R-UX-05, spec 08 §8.3): at the bottom, so it never covers the headline; "Accept" and
 * "Decline" look the same, so neither is pushed. Shown until the reader chooses; the privacy page can change it.
 */
export function ConsentBar({ privacyHref, labels }: { privacyHref: string; labels: Labels }) {
  const visible = useSyncExternalStore(subscribe, undecided, () => false);
  if (!visible) return null;
  const button = "min-h-11 min-w-24 rounded-lg border bg-background px-4 font-semibold hover:bg-muted";
  return (
    <div role="region" aria-label={labels.label} className="fixed inset-x-0 bottom-0 z-40 border-t bg-card shadow-[0_-4px_16px_rgb(0_0_0/0.08)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
        <p className="me-auto text-sm">
          {labels.text}{" "}
          <Link href={privacyHref} className="font-semibold text-primary underline underline-offset-4">
            {labels.privacy}
          </Link>
        </p>
        <div className="flex gap-2">
          <button type="button" className={button} onClick={() => saveConsent("denied")}>
            {labels.decline}
          </button>
          <button type="button" className={button} onClick={() => saveConsent("granted")}>
            {labels.accept}
          </button>
        </div>
      </div>
    </div>
  );
}
