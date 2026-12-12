import type { Page } from "@playwright/test";

/**
 * Waits until React has hydrated the page's controls. Filling an input before that loses the text
 * (React takes over the input with its own empty value), which happens on slow CI runners. Any control
 * in <main> counts (a field, a button or a link), so pages without a form field (lists) work too.
 */
export async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const field = document.querySelector("main input, main textarea, main [contenteditable]");
    const control = field ?? document.querySelector("main button, main a[href]");
    return Boolean(control) && Object.keys(control!).some((key) => key.startsWith("__reactProps"));
  });
}
