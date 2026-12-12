import { expect, test } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { pool, signIn, staff } from "./support/staff";

/**
 * Spec 08 · Navigation, home blocks and social accounts (F-J31 navigation part, A-SITE-04, A-SITE-07).
 * The menu, home and social groups are shared by every public page, so these flows run on the desktop
 * project only, in order, and put each group back at the end. They change only items other suites don't
 * read: the Opinion and About menu links, the Latest home block and the X account.
 */
async function resetGroups() {
  await pool.query("DELETE FROM setting_change WHERE setting_key IN ('menu', 'home', 'social')");
  await pool.query("DELETE FROM site_setting WHERE key IN ('menu', 'home', 'social')");
}

const headerLinks = async (page: import("@playwright/test").Page) =>
  page
    .getByRole("banner")
    .getByRole("navigation")
    .first()
    .locator("a[href^='/ar']")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));

test.describe("settings: navigation, home and social", () => {
  test.describe.configure({ mode: "serial" });

  test.skip(({ isMobile }) => isMobile, "Saves the shared menu, home and social groups: desktop only");
  test.afterAll(async ({}, testInfo) => {
    if (testInfo.project.name === "desktop") await resetGroups();
  });

  test("F-J31: hiding Opinion and moving About first changes the public header; hiding Latest removes it from the home page", async ({ page, context, baseURL }) => {
    await resetGroups();
    await signIn(context, await staff(["siteNav"]), baseURL!);
    await page.goto("/dashboard/settings/navigation");
    await waitForHydration(page);

    await page.getByRole("switch", { name: "إظهار رأي وتحليل", exact: true }).click();
    const aboutUp = page.getByRole("button", { name: "حرّك عن خالد فوق" });
    while (await aboutUp.isEnabled()) await aboutUp.click();
    await page.getByRole("switch", { name: "إظهار آخر الأخبار في الرئيسية" }).click();
    await expect(page.getByText("عندك تغييرات ما انحفظت")).toBeVisible();
    await page.getByRole("button", { name: "احفظ", exact: true }).click();
    await expect(page.getByText("انحفظ · الموقع تحدّث").first()).toBeVisible();

    await expect(async () => {
      await page.goto("/ar");
      const links = await headerLinks(page);
      expect(links[0]).toBe("/ar/about");
      expect(links).not.toContain("/ar/opinion");
      await expect(page.locator("#home-latest")).toHaveCount(0);
    }).toPass({ timeout: 15_000 });
  });

  test("a menu link must be https; the history shows the menu change", async ({ page, context, baseURL }) => {
    await signIn(context, await staff("owner"), baseURL!);
    await page.goto("/dashboard/settings/navigation");
    await waitForHydration(page);
    await page.getByRole("button", { name: "أضف رابط" }).click();
    await page.getByLabel("الرابط", { exact: true }).fill("http://example.com");
    await page.locator("#add-link-label-ar").fill("بودكاست");
    await page.getByRole("button", { name: "أضف", exact: true }).click();
    await expect(page.getByText("اكتب رابط يبدأ بـ https://")).toBeVisible();

    await page.goto("/dashboard/settings/history");
    await expect(page.getByText("روابط القائمة").first()).toBeVisible();
  });

  test("A-SITE-07: an X handle becomes a link in the public footer; a template without {link} is refused", async ({ page, context, baseURL }) => {
    await signIn(context, await staff(["siteSocial"]), baseURL!);
    await page.goto("/dashboard/settings/social");
    await waitForHydration(page);

    await page.locator("#account-x").fill("@kn_e2e");
    await page.locator("#account-x").blur();
    await expect(page.locator("#account-x")).toHaveValue("https://x.com/kn_e2e");
    await page.locator("#whatsapp-template").fill("*{title}*");
    await page.getByRole("button", { name: "احفظ", exact: true }).click();
    await expect(page.getByText("فيه متغير غير مسموح أو ناقص في النص.").first()).toBeVisible();

    await page.locator("#whatsapp-template").fill("*{title}*\n\n{link}");
    await expect(page.getByTestId("whatsapp-preview")).toContainText("https://");
    await page.getByRole("button", { name: "احفظ", exact: true }).click();
    await expect(page.getByText("انحفظ · الموقع تحدّث").first()).toBeVisible();

    await expect(async () => {
      const html = await (await page.request.get("/ar")).text();
      expect(html).toContain('href="https://x.com/kn_e2e"');
    }).toPass({ timeout: 15_000 });
  });
});
