import Link from "next/link";
import { ConsentButtons } from "./consent-buttons";

type Labels = { text: string; accept: string; decline: string; privacy: string; label: string };

/**
 * Analytics consent (R-UX-05, spec 08 §8.3): a small card at the bottom as in the prototype, so it never covers the headline; "Accept" and
 * "Decline" look the same, so neither is pushed. The bar is in the server HTML, so it paints with the page
 * instead of popping in after hydration; the before-paint script hides it for readers who already chose
 * (`data-consent` on <html>, see frame-head). Only the two buttons need JavaScript.
 */
export function ConsentBar({ privacyHref, labels }: { privacyHref: string; labels: Labels }) {
  return (
    <div
      role="region"
      aria-label={labels.label}
      data-consent-bar
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] z-40 mx-auto max-w-[560px] rounded-[14px] border bg-card px-3.5 py-3 shadow-[0_6px_24px_rgb(19_33_43/0.08)]"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <p className="flex-[1_1_220px] text-[0.88rem]">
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
