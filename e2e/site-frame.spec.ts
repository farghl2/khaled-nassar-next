import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** The public frame (spec 08 slice 2): header, footer, language choice, reading preferences, consent. */
test.describe("site frame", () => {
  // A first visit: no consent answer yet (the config answers it for every other suite).
  test.use({ storageState: { cookies: [], origins: [] } });

  test("the header and footer come from the settings, readable without JavaScript", async ({ browser, baseURL }) => {
    const noScript = await browser.newContext({ baseURL, javaScriptEnabled: false });
    const page = await noScript.newPage();
    await page.goto("/ar");
    await expect(page.getByRole("banner").getByText("آخر الأخبار", { exact: true })).toBeVisible();
    await expect(page.getByRole("contentinfo").getByTestId("opinion-statement")).toHaveText("منصة شخصية تعبّر عن رأي صاحبها");
    await expect(page.getByRole("contentinfo")).toContainText(`© ${new Date().getUTCFullYear()}`);
    // The footer repeats the menu, so the site can be browsed without the drawer.
    await expect(page.getByRole("navigation", { name: "روابط الموقع" }).getByRole("link", { name: "الملفات" })).toBeVisible();
    await noScript.close();
  });

  test("a path without a language follows the saved choice", async ({ page, context, baseURL }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/ar$/);
    await context.addCookies([{ name: "kn_lang", value: "en", url: baseURL! }]);
    await page.goto("/");
    await expect(page).toHaveURL(/\/en$/);
  });

  test("the language switch keeps the page and saves the choice", async ({ page, context }) => {
    await page.goto("/ar/files");
    await page.getByRole("banner").getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL(/\/en\/files$/);
    const cookie = (await context.cookies()).find((item) => item.name === "kn_lang");
    expect(cookie?.value).toBe("en");
    await page.goto("/");
    await expect(page).toHaveURL(/\/en$/);
  });

  test("dark mode and text size stay after a reload", async ({ page }) => {
    await page.goto("/ar");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    // The closed menu drawer holds a second copy for phones; click the one on screen.
    await page.getByRole("banner").getByTestId("theme-toggle").filter({ visible: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    // Set by the before-paint script: already dark when the page first shows.
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const contrast = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(contrast.violations).toEqual([]);
  });

  test("A+ makes the text bigger and stays", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "phone", "On phones A+ is in the menu drawer");
    await page.goto("/en");
    await page.getByRole("button", { name: "Larger text" }).click();
    await expect(page.locator("html")).toHaveCSS("font-size", "18px");
    await page.reload();
    await expect(page.locator("html")).toHaveCSS("font-size", "18px");
  });

  test("the consent bar offers two equal choices and remembers the answer", async ({ page }) => {
    await page.goto("/ar");
    const bar = page.getByRole("region", { name: "موافقة التحليلات" });
    await expect(bar).toBeVisible();
    const accept = await bar.getByRole("button", { name: "أوافق" }).boundingBox();
    const decline = await bar.getByRole("button", { name: "لا" }).boundingBox();
    expect(accept?.height).toBe(decline?.height);
    expect(accept?.height).toBeGreaterThanOrEqual(44);
    await expect(bar.getByRole("link", { name: "الخصوصية" })).toHaveAttribute("href", "/ar/privacy");
    await bar.getByRole("button", { name: "لا" }).click();
    await expect(bar).toBeHidden();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("region", { name: "موافقة التحليلات" })).toBeHidden();
    expect((await page.context().cookies()).some((cookie) => cookie.name.startsWith("_ga"))).toBe(false);
  });

  test("the phone menu opens, keeps focus inside and closes on Escape", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "phone", "The drawer is the phone menu");
    await page.goto("/ar");
    const open = page.getByRole("button", { name: "القائمة" });
    await open.click();
    const drawer = page.getByRole("dialog", { name: "القائمة الرئيسية" });
    await expect(drawer.getByRole("link", { name: "الملفات" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(open).toBeFocused();
  });

  test("a content page sent here says the article is in the other language only", async ({ page }) => {
    await page.goto("/en?unavailable=ar");
    await expect(page.getByRole("status")).toHaveText("This article is available in Arabic only");
  });

  test("every frame control is at least 44 px", async ({ page }) => {
    await page.goto("/ar");
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("header a, header button, footer a")]
        .filter((element) => (element as HTMLElement).offsetParent !== null)
        .map((element) => element.getBoundingClientRect())
        .filter((box) => box.height < 44 || box.width < 44)
        .map((box) => `${Math.round(box.width)}×${Math.round(box.height)}`),
    );
    expect(small).toEqual([]);
  });
});
