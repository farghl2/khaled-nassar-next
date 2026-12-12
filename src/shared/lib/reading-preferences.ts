/**
 * Reading preferences kept on the device (R-UX-03, spec 08 §8.3): theme and text size. An inline script
 * applies them before the first paint, so a dark-mode reader never sees a light flash. The same script marks a
 * stored consent choice on <html>, so the consent bar (in the server HTML) is hidden before paint too.
 */

import { CONSENT_ATTRIBUTE, CONSENT_KEY } from "./consent";

export type ThemeChoice = "light" | "dark" | "system";

export const THEME_KEY = "kn-theme";
export const TEXT_SIZE_KEY = "kn-text-size";

/** Root font sizes, from A− to A+. Everything is sized in rem, so the whole page follows. */
export const TEXT_SIZES = ["87.5%", "100%", "112.5%", "125%"] as const;
export const DEFAULT_TEXT_SIZE_STEP = 1;

/** The step after pressing A− (-1) or A+ (+1), kept inside the list. */
export function nextTextSizeStep(step: number, change: -1 | 1): number {
  return Math.min(TEXT_SIZES.length - 1, Math.max(0, step + change));
}

/** A stored step, or the default when missing or invalid. */
export function parseTextSizeStep(stored: string | null): number {
  const step = Number(stored);
  return stored !== null && Number.isInteger(step) && step >= 0 && step < TEXT_SIZES.length ? step : DEFAULT_TEXT_SIZE_STEP;
}

/**
 * The script that runs before paint. The site's default theme is written in; everything else comes from
 * device storage. It never throws: storage can be blocked (private mode, settings).
 */
export function readingPreferencesScript(defaultTheme: ThemeChoice): string {
  const settings = JSON.stringify({ theme: defaultTheme, themeKey: THEME_KEY, sizeKey: TEXT_SIZE_KEY, sizes: TEXT_SIZES, consentKey: CONSENT_KEY, consentAttribute: CONSENT_ATTRIBUTE });
  return `(function(c){var d=document.documentElement;try{var t=localStorage.getItem(c.themeKey);if(t!=="light"&&t!=="dark")t=c.theme;if(t==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";d.setAttribute("data-theme",t);var z=localStorage.getItem(c.sizeKey),s=z===null?null:c.sizes[Number(z)];if(s)d.style.fontSize=s;var k=localStorage.getItem(c.consentKey);if(k==="granted"||k==="denied")d.setAttribute(c.consentAttribute,k);}catch(e){d.setAttribute("data-theme",c.theme==="dark"?"dark":"light");}})(${settings});`;
}

/** The theme the server writes on `<html>` before the script runs. */
export function serverTheme(defaultTheme: ThemeChoice): "light" | "dark" {
  return defaultTheme === "dark" ? "dark" : "light";
}
