import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { pool, signIn, staff } from "./support/staff";

/**
 * Spec 08 · SEO settings and manual redirects (F-J32). Hiding the site changes the shared seo group, so the
 * saving flows run on the desktop project only and in order, and put seo back to its defaults at the end.
 */

async function resetSeo() {
  await pool.query("DELETE FROM setting_change WHERE setting_key = 'seo'");
  await pool.query("DELETE FROM site_setting WHERE key = 'seo'");
}

test.describe("settings: seo and redirects", () => {
  test.describe.configure({ mode: "serial" });

  test.skip(({ isMobile }) => isMobile, "Saves the shared seo group: desktop only (the phone checks layout below)");
  const suffix = `${Date.now()}`;
  test.afterAll(async ({}, testInfo) => {
    if (testInfo.project.name !== "desktop") return;
    await resetSeo();
    await pool.query("DELETE FROM redirect WHERE from_path LIKE $1", [`%e2e-${suffix}%`]);
  });

  test("F-J32: a title template without {title} is refused", async ({ page, context, baseURL }) => {
    await resetSeo();
    await signIn(context, await staff("owner"), baseURL!);
    await page.goto("/dashboard/settings/seo");
    await waitForHydration(page);

    await page.locator("#titleTemplate-ar").fill("خالد نصار");
    await page.getByRole("button", { name: "احفظ" }).first().click();
    await expect(page.locator("#titleTemplate-ar")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText("انحفظ · الموقع تحدّث")).toHaveCount(0);
  });

  test("F-J32: hiding needs the typed site name, then shows the banner, noindex and Disallow: /; showing it again", async ({ page, context, baseURL }) => {
    await resetSeo();
    await signIn(context, await staff("owner"), baseURL!);
    await page.goto("/dashboard/settings/seo");
    await waitForHydration(page);

    await page.getByRole("switch", { name: "ظاهر في البحث" }).click();
    await page.locator("#hide-confirmation").fill("اسم غلط");
    await page.getByRole("button", { name: "احفظ" }).first().click();
    await expect(page.getByText("اكتب اسم الموقع بالضبط عشان تأكد الإخفاء.").first()).toBeVisible();

    await page.locator("#hide-confirmation").fill("آخر الأخبار مع خالد نصار");
    await page.getByRole("button", { name: "احفظ" }).first().click();
    await expect(page.getByText("انحفظ · الموقع تحدّث")).toBeVisible();

    await page.goto("/dashboard");
    await expect(page.getByText("الموقع مخفي عن محركات البحث")).toBeVisible();
    // The page's own robots tag changes at once; the proxy's header follows within its 15 s memory.
    expect(await (await page.request.get("/ar")).text()).toMatch(/<meta name="robots" content="noindex/);
    await expect(async () => {
      expect((await page.request.get("/ar")).headers()["x-robots-tag"]).toContain("noindex");
    }).toPass({ timeout: 30_000 });
    expect(await (await page.request.get("/robots.txt")).text()).toContain("Disallow: /");

    await page.goto("/dashboard/settings/seo");
    await waitForHydration(page);
    await page.getByRole("switch", { name: "مخفي الحين" }).click();
    await page.getByRole("button", { name: "احفظ" }).first().click();
    await expect(page.getByText("انحفظ · الموقع تحدّث")).toBeVisible();
  });

  test("F-J32: a manual redirect sends the old link to the new one; a loop is refused", async ({ page, context, baseURL }) => {
    await signIn(context, await staff("owner"), baseURL!);
    await page.goto("/dashboard/settings/seo/redirects");
    await waitForHydration(page);

    const from = `/ar/e2e-${suffix}-old`;
    await page.getByLabel("الرابط القديم").fill(from);
    await page.getByLabel("الرابط الجديد").fill("/ar/files");
    await page.getByRole("button", { name: "أضف", exact: true }).click();
    await expect(page.getByText("انضاف التحويل")).toBeVisible();
    await expect(page.getByTestId("redirect-row").filter({ hasText: from })).toBeVisible();

    const response = await page.request.get(from, { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(response.headers().location).toContain("/ar/files");

    await page.getByLabel("الرابط القديم").fill(`/ar/e2e-${suffix}-loop`);
    await page.getByLabel("الرابط الجديد").fill(`/ar/e2e-${suffix}-loop`);
    await page.getByRole("button", { name: "أضف", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: /يرجع لنفسه|يبدأ بـ/ })).toBeVisible();
  });
});

test.describe("seo screens on a phone and desktop", () => {
  test("seo and redirects: no horizontal scroll, 44 px targets, no axe violations", async ({ page, context, baseURL }) => {
    await signIn(context, await staff("owner"), baseURL!);
    for (const path of ["/dashboard/settings/seo", "/dashboard/settings/seo/redirects"]) {
      await page.goto(path);
      await waitForHydration(page);
      await expect(page.locator("main [aria-busy=true]")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const small = await page.locator("main").evaluate((main) =>
        [...main.querySelectorAll<HTMLElement>("a, button, input, [role=button], [role=switch]")]
          .filter((element) => element.offsetParent !== null && !element.closest("iframe"))
          .map((element) => element.getBoundingClientRect())
          .filter((box) => box.width > 0 && (box.height < 44 || box.width < 44))
          .map((box) => `${Math.round(box.width)}x${Math.round(box.height)}`),
      );
      expect(small, `targets under 44 px on ${path}`).toEqual([]);
      const axe = await new AxeBuilder({ page }).include("main").exclude("iframe").analyze();
      expect(axe.violations, path).toEqual([]);
    }
  });
});
