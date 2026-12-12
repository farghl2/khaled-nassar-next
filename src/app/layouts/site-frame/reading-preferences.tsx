"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { nextTextSizeStep, TEXT_SIZE_KEY, TEXT_SIZES, THEME_KEY, DEFAULT_TEXT_SIZE_STEP } from "@/shared/lib/reading-preferences";

type Labels = { group: string; dark: string; smaller: string; larger: string };

function store(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage blocked: the choice holds until the page is left.
  }
}

/** Watches <html>: the before-paint script and every copy of these buttons write the choice there. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "style"] });
  return () => observer.disconnect();
}

const isDark = () => document.documentElement.getAttribute("data-theme") === "dark";
const currentStep = () => {
  const step = (TEXT_SIZES as readonly string[]).indexOf(document.documentElement.style.fontSize);
  return step === -1 ? DEFAULT_TEXT_SIZE_STEP : step;
};

/**
 * Theme toggle and A− / A+ (R-UX-03). The values live on <html>, so the header and the drawer copies
 * stay in step. A− and A+ keep their visible text in the accessible name ("A+ Larger text"), as WCAG 2.5.3 asks. In the header A− / A+ show from 640 px; the phone drawer shows all three (`everywhere`).
 */
export function ReadingPreferences({ labels, everywhere = false }: { labels: Labels; everywhere?: boolean }) {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  const step = useSyncExternalStore(subscribe, currentStep, () => DEFAULT_TEXT_SIZE_STEP);

  const toggleTheme = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    store(THEME_KEY, next);
  };

  const changeSize = (change: -1 | 1) => {
    const next = nextTextSizeStep(step, change);
    document.documentElement.style.fontSize = TEXT_SIZES[next] ?? "";
    store(TEXT_SIZE_KEY, String(next));
  };

  const button = "size-11 shrink-0 place-items-center rounded-lg font-semibold hover:bg-muted disabled:opacity-50";
  const sizeButton = everywhere ? `${button} grid` : `${button} hidden sm:grid`;
  return (
    <div role="group" aria-label={labels.group} className="flex items-center">
      <button type="button" className={sizeButton} onClick={() => changeSize(-1)} disabled={step === 0}>
        A−<span className="sr-only"> {labels.smaller}</span>
      </button>
      <button type="button" className={sizeButton} onClick={() => changeSize(1)} disabled={step === TEXT_SIZES.length - 1}>
        A+<span className="sr-only"> {labels.larger}</span>
      </button>
      <button type="button" className={`${button} grid`} onClick={toggleTheme} aria-pressed={dark} aria-label={labels.dark} data-testid="theme-toggle">
        {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
      </button>
    </div>
  );
}
