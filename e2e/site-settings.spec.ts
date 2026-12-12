import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { NO_ACCESS, pool, signIn, staff } from "./support/staff";

/**
 * Spec 08 · Settings hub, identity and history (F-J29, F-J31 identity part, A-SITE-08).
 * Saving changes the one shared identity group, so the saving flows run on the desktop project only and in
 * order; the phone project checks the screens at 390 px. Other suites read the header name and the opinion
 * statement, so these tests change only the brand colour and the header's second line, and put identity
 * back to its defaults at the end.
 */

/** The light brand colour the public site uses now (from the frame's <style>). */
async function publicBrandColour(page: Page): Promise<string> {
  const html = await (await page.request.get("/ar")).text();
  return /:root\{--primary:(#[0-9a-f]{6})/.exec(html)?.[1] ?? "";
}

async function resetIdentity() {
  await pool.query("DELETE FROM setting_change WHERE setting_key = 'identity'");
  await pool.query("DELETE FROM site_setting WHERE key = 'identity'");
}

test.describe("settings: identity and history", () => {
  test.describe.configure({ mode: "serial" });

  test.skip(({ isMobile }) => isMobile, "Saves the shared identity group: desktop only (the phone checks layout below)");
  test.afterAll(async ({}, testInfo) => {
    if (testInfo.project.name === "desktop") await resetIdentity();
  });

  test("F-J31: a preset colour shows on the public site at once; a low-contrast colour is refused with its ratio", async ({ page, context, baseURL }) => {
    await resetIdentity();
    await signIn(context, await staff("owner"), baseURL!);
    await page.goto("/dashboard/settings/identity");
    await waitForHydration(page);

    await page.getByRole("button", { name: "#1F4E8C" }).click();
    await page.locator("#headerSecondLine-ar").fill("مع خالد نصار · تجربة");
    await expect(page.getByText("عندك تغييرات ما انحفظت")).toBeVisible();
    await page.getByRole("button", { name: "احفظ", exact: true }).click();
    await expect(page.getByText("انحفظ · الموقع تحدّث")).toBeVisible();

    await expect(async () => expect(await publicBrandColour(page)).toBe("#1f4e8c")).toPass({ timeout: 15_000 });
    const site = await context.newPage();
    await site.goto("/ar");
    await expect(site.getByRole("banner").getByText("مع خالد نصار · تجربة")).toBeVisible();
    await site.close();

    await page.locator("#brandColour").fill("#4fbfa8");
    await expect(page.locator("#brandColour-note")).toContainText("التباين 2.1:1");
    await expect(page.getByRole("button", { name: "احفظ", exact: true })).toBeDisabled();
  });

  test("F-J29: search finds the logo, leaving with changes asks first, and history restores the old colour", async ({ page, context, baseURL }) => {
    await signIn(context, await staff("owner"), baseURL!);
    await page.goto("/dashboard/settings");
    await waitForHydration(page);
    await page.getByRole("searchbox").fill("شعار");
    await page.getByRole("link", { name: /الشعار/ }).first().click();
    await expect(page).toHaveURL(/\/dashboard\/settings\/identity#field-logoMediaId$/);
    await expect(page.locator("#field-logoMediaId")).toBeFocused();

    // Change, then leave: the in-page prompt, and Save from it.
    await page.getByRole("button", { name: "#7A2E5C" }).click();
    await page.getByRole("link", { name: "الإعدادات" }).first().click();
    const prompt = page.getByRole("alertdialog");
    await expect(prompt.getByRole("button", { name: "تجاهلها" })).toBeVisible();
    await prompt.getByRole("button", { name: "ارجع" }).click();
    await expect(prompt).toBeHidden();
    await page.getByRole("link", { name: "الإعدادات" }).first().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "احفظ" }).click();
    await expect(page).toHaveURL(/\/dashboard\/settings$/);
    await expect(async () => expect(await publicBrandColour(page)).toBe("#7a2e5c")).toPass({ timeout: 15_000 });

    // History: restore the colour from before the last save.
    await page.goto("/dashboard/settings/history");
    const latest = page.getByRole("listitem").filter({ hasText: "لون العلامة" }).first();
    await latest.getByRole("button").first().click();
    await expect(latest.getByText("#7A2E5C")).toBeVisible();
    await latest.getByRole("button", { name: "رجّع القيمة القديمة" }).click();
    await latest.getByRole("alertdialog").getByRole("button", { name: "رجّعه" }).click();
    await expect(page.getByText("رجعت القيمة القديمة")).toBeVisible();
    await expect(async () => expect(await publicBrandColour(page)).toBe("#1f4e8c")).toPass({ timeout: 15_000 });
    await page.reload();
    await expect(page.getByText("استرجاع").first()).toBeVisible();
  });

  test("staff with only Social settings can't open Identity and see no identity history", async ({ page, context, baseURL }) => {
    await signIn(context, await staff(["siteSocial"]), baseURL!);
    await page.goto("/dashboard/settings");
    await waitForHydration(page);
    await expect(page.getByRole("link", { name: /هوية الموقع والشكل/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /سجل التغييرات/ })).toBeVisible();
    await page.goto("/dashboard/settings/identity");
    await expect(page.getByText(NO_ACCESS)).toBeVisible();
    await expect(page.locator("#brandColour")).toHaveCount(0);
    await page.goto("/dashboard/settings/history");
    // The navigation suite may have saved Social meanwhile; whatever is listed, nothing is from Identity.
    await expect(page.getByText("ما فيه تغييرات بعد. أي حفظ في الإعدادات يظهر هنا.").or(page.getByText("الحسابات والواتساب").first())).toBeVisible();
    await expect(page.getByText("هوية الموقع والشكل")).toHaveCount(0);
  });
});

test.describe("settings screens on a phone and desktop", () => {
  test("hub, identity, navigation, social and history: no horizontal scroll, 44 px targets, no axe violations", async ({ page, context, baseURL }) => {
    await signIn(context, await staff("owner"), baseURL!);
    for (const path of ["/dashboard/settings", "/dashboard/settings/identity", "/dashboard/settings/navigation", "/dashboard/settings/social", "/dashboard/settings/ai-crawlers", "/dashboard/settings/integrations", "/dashboard/settings/pages", "/dashboard/settings/history"]) {
      await page.goto(path);
      if (path.endsWith("/history")) await expect(page.getByText("ما فيه تغييرات بعد").or(page.getByRole("listitem").first()).first()).toBeVisible();
      else await waitForHydration(page);
      await expect(page.locator("main [aria-busy=true]")).toHaveCount(0);
      // Names what sticks out, so a failure says where to look.
      const overflow = await page.evaluate(() =>
        document.documentElement.scrollWidth <= window.innerWidth
          ? []
          : [...document.querySelectorAll<HTMLElement>("body *")]
              .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 1 || element.getBoundingClientRect().left < -1)
              .slice(0, 5)
              .map((element) => `${element.tagName.toLowerCase()}.${element.className.toString().slice(0, 80)}`),
      );
      expect(overflow, `horizontal scroll on ${path}`).toEqual([]);
      const small = await page.locator("main").evaluate((main) =>
        [...main.querySelectorAll<HTMLElement>("a, button, input, [role=button]")]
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
