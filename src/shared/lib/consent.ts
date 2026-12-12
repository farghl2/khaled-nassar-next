/**
 * The analytics consent choice (R-UX-05, spec 08 §8.3), kept on the device. The GA tag (slice 9) reads
 * it and listens to CONSENT_EVENT; the privacy page can change it.
 */
export type ConsentChoice = "granted" | "denied";

export const CONSENT_KEY = "kn-consent";
export const CONSENT_EVENT = "kn:consent";
/** Set on <html> once the reader has chosen (by the before-paint script, then by `saveConsent`); CSS hides the bar. */
export const CONSENT_ATTRIBUTE = "data-consent";

export function parseConsent(stored: string | null): ConsentChoice | null {
  return stored === "granted" || stored === "denied" ? stored : null;
}

export function readConsent(): ConsentChoice | null {
  try {
    return parseConsent(window.localStorage.getItem(CONSENT_KEY));
  } catch {
    return null;
  }
}

/** Saves the choice and tells the page (the GA tag updates Consent Mode without a reload). */
export function saveConsent(choice: ConsentChoice): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    // Storage blocked: the choice holds for this page only.
  }
  document.documentElement.setAttribute(CONSENT_ATTRIBUTE, choice);
  window.dispatchEvent(new CustomEvent<ConsentChoice>(CONSENT_EVENT, { detail: choice }));
}
