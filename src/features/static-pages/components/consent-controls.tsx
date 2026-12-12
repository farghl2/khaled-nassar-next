"use client";

import { useSyncExternalStore } from "react";
import { CONSENT_EVENT, readConsent, saveConsent, type ConsentChoice } from "@/shared/lib/consent";

type Labels = { title: string; granted: string; denied: string; undecided: string; accept: string; decline: string };

function subscribe(onChange: () => void) {
  window.addEventListener(CONSENT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CONSENT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * The analytics choice on the privacy page (R-UX-05, T-LEGAL-02): the reader sees what they chose and can
 * change it. Both buttons look the same, as on the consent bar.
 */
export function ConsentControls({ labels }: { labels: Labels }) {
  const choice = useSyncExternalStore<ConsentChoice | null | "unknown">(subscribe, readConsent, () => "unknown");
  const status = choice === "granted" ? labels.granted : choice === "denied" ? labels.denied : labels.undecided;
  const button = "min-h-11 min-w-24 rounded-lg border bg-background px-4 font-semibold hover:bg-muted aria-pressed:border-primary aria-pressed:text-primary";
  return (
    <section aria-labelledby="consent-title" className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <h2 id="consent-title" className="font-display text-lg font-bold">
        {labels.title}
      </h2>
      <p role="status" className="text-muted-foreground">
        {choice === "unknown" ? labels.undecided : status}
      </p>
      <div className="flex gap-2">
        <button type="button" className={button} aria-pressed={choice === "denied"} onClick={() => saveConsent("denied")}>
          {labels.decline}
        </button>
        <button type="button" className={button} aria-pressed={choice === "granted"} onClick={() => saveConsent("granted")}>
          {labels.accept}
        </button>
      </div>
    </section>
  );
}
