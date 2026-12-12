import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { pool, signIn, staff } from "./support/staff";

/**
 * Spec 08 · The About page settings (F-J30, A-SITE-02). The about group is read by the public About page
 * and the Person JSON-LD on every page, so the saving flow runs on the desktop project only and puts the
 * group back at the end. The phone project checks the screen's layout.
 */
async function resetAbout() {
  await pool.query("DELETE FROM setting_change WHERE setting_key = 'about'");
  await pool.query("DELETE FROM site_setting WHERE key = 'about'");
}

const jsonLd = async (page: Page) => (await page.locator("script[type='application/ld+json']").allTextContents()).map((text) => JSON.parse(text) as unknown);

/** Every Person node in the page's JSON-LD, at any depth. */
function people(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(people);
  if (!value || typeof value !== "object") return [];
  const node = value as Record<string, unknown>;
  return [...(node["@type"] === "Person" ? [node] : []), ...Object.values(node).flatMap(people)];
}

test.describe("settings: the About page", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(({ isMobile }) => isMobile, "Saves the shared about group: desktop only (the phone checks layout below)");
  test.afterAll(async ({}, testInfo) => {
    if (testInfo.project.name === "desktop") await resetAbout();
  });

  test("F-J30: edit the bio and title, put articles first, preview on a phone, save; the About page and its Person JSON-LD follow", async ({ page, context, baseURL }) => {
    await resetAbout();
    await signIn(context, await staff(["siteAbout"]), baseURL!);
    await page.goto("/dashboard/settings/about");
    await waitForHydration(page);

    // An empty bio is flagged per language before anything is typed.
    await expect(page.getByTestId("bio-missing-ar")).toBeVisible();

    await page.locator("#title-ar").fill("محلل سياسي");
    await page.locator("#title-en").fill("Political analyst");
    const bio = page.getByRole("textbox", { name: "السيرة (عربي)" });
    await bio.click();
    await page.keyboard.type("صحفي كويتي يكتب عن السياسة والاقتصاد.");
    await expect(page.getByTestId("bio-missing-ar")).toHaveCount(0);

    await page.locator("#specialities-ar").fill("السياسة");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "شيل السياسة" })).toBeVisible();

    const articlesUp = page.getByRole("button", { name: "حرّك المقالات فوق" });
    while (await articlesUp.isEnabled()) await articlesUp.click();

    // The preview shows the unsaved bio at phone width.
    await page.getByRole("button", { name: "هاتف", exact: true }).click();
    const preview = page.frameLocator("iframe[title='معاينة الموقع']");
    await expect(preview.getByText("صحفي كويتي يكتب عن السياسة والاقتصاد.")).toBeVisible();
    await expect(preview.getByText("محلل سياسي")).toBeVisible();

    await page.getByRole("button", { name: "احفظ", exact: true }).click();
    await expect(page.getByText("انحفظ · الموقع تحدّث").first()).toBeVisible();

    await expect(async () => {
      await page.goto("/ar/about");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByText("صحفي كويتي يكتب عن السياسة والاقتصاد.")).toBeVisible();
      await expect(page.getByText("محلل سياسي").first()).toBeVisible();
      const headings = await page.locator("main h2").allTextContents();
      expect(headings[0]).toContain("المقالات");
      const titles = (await jsonLd(page)).flatMap(people).map((person) => person.jobTitle);
      expect(titles).toContain("محلل سياسي");
    }).toPass({ timeout: 15_000 });
  });

  test("a video host other than YouTube or Vimeo is refused next to the field; a YouTube link saves; the history shows the About change", async ({ page, context, baseURL }) => {
    await signIn(context, await staff("owner"), baseURL!);
    await page.goto("/dashboard/settings/about");
    await waitForHydration(page);
    await page.locator("#intro-video").fill("https://example.com/watch?v=abc");
    await page.getByRole("button", { name: "احفظ", exact: true }).click();
    await expect(page.locator("#intro-video")).toHaveAttribute("aria-invalid", "true");
    await page.locator("#intro-video").fill("https://youtu.be/dQw4w9WgXcQ");
    await page.getByRole("button", { name: "احفظ", exact: true }).click();
    await expect(page.getByText("انحفظ · الموقع تحدّث").first()).toBeVisible();

    await page.goto("/dashboard/settings/history");
    await expect(page.getByText("صفحة عن الصحفي").first()).toBeVisible();
  });

  test("the About page plays no third-party video until the reader taps it", async ({ page }) => {
    const thirdParty: string[] = [];
    page.on("request", (request) => {
      if (/youtube|ytimg|vimeo/.test(new URL(request.url()).hostname)) thirdParty.push(request.url());
    });
    await expect(async () => {
      await page.goto("/ar/about");
      await expect(page.getByRole("link", { name: /شغّل الفيديو التعريفي/ })).toBeVisible();
    }).toPass({ timeout: 15_000 });
    expect(thirdParty).toEqual([]);
  });
});

test.describe("the About settings screen on a phone and desktop", () => {
  test("no horizontal scroll, 44 px targets, no axe violations", async ({ page, context, baseURL }) => {
    await signIn(context, await staff("owner"), baseURL!);
    await page.goto("/dashboard/settings/about");
    await waitForHydration(page);
    await expect(page.locator("main [aria-busy=true]")).toHaveCount(0);
    // Names the elements that stick out, so a failure says where to look.
    const tooWide = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("main *")]
        .filter((element) => !element.parentElement?.closest(".overflow-hidden, .truncate, .sr-only"))
        .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 1 || element.getBoundingClientRect().left < -1)
        .slice(0, 5)
        .map((element) => `${element.tagName.toLowerCase()}.${element.className.toString().slice(0, 60)}`),
    );
    expect(tooWide).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const small = await page.locator("main").evaluate((main) =>
      [...main.querySelectorAll<HTMLElement>("a, button, input, [role=button]")]
        .filter((element) => element.offsetParent !== null && !element.closest("iframe"))
        .map((element) => element.getBoundingClientRect())
        .filter((box) => box.width > 0 && (box.height < 44 || box.width < 44))
        .map((box) => `${Math.round(box.width)}x${Math.round(box.height)}`),
    );
    expect(small).toEqual([]);
    const axe = await new AxeBuilder({ page }).include("main").exclude("iframe").analyze();
    expect(axe.violations).toEqual([]);
  });
});
