"use client";

import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { VARIANTS } from "@/shared/lib/motion";
import { addDismissed, agoParts, asPublicBreaking, DISMISSED_KEY, readDismissed, shouldShow, type PublicBreaking } from "../lib/breaking-banner";

export interface BreakingBannerLabels {
  /** "عاجل": the bar's tag and the region's name. */
  breaking: string;
  /** "قبل {n} د", with `{n}` kept for the number. */
  minutesAgo: string;
  hoursAgo: string;
  dismiss: string;
}

function readStoredDismissed(): string[] {
  try {
    return readDismissed(window.localStorage.getItem(DISMISSED_KEY));
  } catch {
    return [];
  }
}

/**
 * The public breaking bar (spec 06 §2.7, §8.3). It asks the CDN-cached API on load and on every page
 * change, so the cached pages never carry it. It lies over the top of the page under the sticky header,
 * so it moves nothing (no layout shift). No ticker; the motion is opacity and transform only.
 */
export function BreakingBanner({ language, showOnHome, labels }: { language: string; showOnHome: boolean; labels: BreakingBannerLabels }) {
  const pathname = usePathname() ?? "";
  const [alert, setAlert] = useState<PublicBreaking | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/public/breaking?language=${language}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        setDismissed(readStoredDismissed());
        setNow(Date.now());
        setAlert(asPublicBreaking(body));
      })
      // No banner is the safe answer to any failure.
      .catch(() => undefined);
    return () => controller.abort();
  }, [language, pathname]);

  const dismiss = useCallback(() => {
    if (!alert) return;
    const next = addDismissed(readStoredDismissed(), alert.id);
    try {
      window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
    } catch {
      // Private mode: it stays hidden until the next page.
    }
    setDismissed(next);
  }, [alert]);

  const visible = now > 0 && shouldShow({ alert, dismissed, pathname, language, showOnHome, now });
  const ago = alert && now > 0 ? agoParts(alert.publishedAt, now) : null;

  return (
    <div className="sticky top-15 z-20 h-0">
      <AnimatePresence>
        {visible && alert && ago ? (
          <motion.div
            key={alert.id}
            role="region"
            aria-label={labels.breaking}
            variants={VARIANTS.fadeUp}
            initial="hidden"
            animate="visible"
            exit="hidden"
            className="absolute inset-x-0 top-0 bg-destructive text-destructive-foreground shadow-md"
          >
            <div className="mx-auto flex max-w-6xl items-center gap-3 ps-4 pe-1">
              <span className="shrink-0 rounded bg-destructive-foreground px-2 py-0.5 text-sm font-bold text-destructive">{labels.breaking}</span>
              <a href={alert.href} className="flex min-h-11 min-w-0 flex-1 items-center font-semibold underline-offset-4 hover:underline">
                <span className="truncate">{alert.headline}</span>
              </a>
              <span className="shrink-0 text-sm opacity-90">{(ago.unit === "minutes" ? labels.minutesAgo : labels.hoursAgo).replace("{n}", String(ago.count))}</span>
              <button type="button" onClick={dismiss} aria-label={labels.dismiss} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-destructive-foreground">
                <X className="size-5" aria-hidden />
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
