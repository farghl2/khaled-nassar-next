import Link from "next/link";
import { ConsentButtons } from "./consent-buttons";

type Labels = { text: string; accept: string; decline: string; privacy: string; label: string };

/**
 * Analytics consent (R-UX-05, spec 08 §8.3): at the bottom, so it never covers the headline; "Accept" and
 * "Decline" look the same, so neither is pushed. The bar is in the server HTML, so it paints with the page
 * instead of popping in after hydration; the before-paint script hides it for readers who already chose
 * (`data-consent` on <html>, see frame-head). Only the two buttons need JavaScript.
 */
export function ConsentBar({ privacyHref, labels }: { privacyHref: string; labels: Labels }) {
  return (
    <div role="region" aria-label={labels.label} data-consent-bar className="fixed inset-x-0 bottom-0 z-40 border-t bg-card shadow-[0_-4px_16px_rgb(0_0_0/0.08)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
        <p className="me-auto text-sm">
          {labels.text}{" "}
          <Link href={privacyHref} className="font-semibold text-primary underline underline-offset-4">
            {labels.privacy}
          </Link>
        </p>
        <ConsentButtons labels={{ accept: labels.accept, decline: labels.decline }} />
      </div>
    </div>
  );
}
