import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * Spec 08 §8.2 and §9: every public page this spec adds or frames has no horizontal scroll at 360 px and no
 * axe violations, in both languages. Static pages are checked in e2e/site-pages.spec.ts, which publishes one.
 */
const PATHS = ["/ar", "/en", "/ar/about", "/en/about", "/ar/corrections", "/en/corrections", "/ar/files", "/ar/opinion"];

test.describe("public pages at 360 px", () => {
  test.use({ viewport: { width: 360, height: 780 } });

  for (const path of PATHS) {
    test(`${path}: no horizontal scroll, no axe violations`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeAttached();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const axe = await new AxeBuilder({ page }).analyze();
      expect(axe.violations, path).toEqual([]);
    });
  }
});
