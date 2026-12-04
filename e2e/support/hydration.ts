import type { Page } from "@playwright/test";

/**
 * Waits until React has hydrated the page's forms. Filling an input before that loses the text
 * (React takes over the input with its own empty value), which happens on slow CI runners.
 */
export async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const field = document.querySelector("main input, main textarea, main [contenteditable]");
    return Boolean(field) && Object.keys(field!).some((key) => key.startsWith("__reactProps"));
  });
}
