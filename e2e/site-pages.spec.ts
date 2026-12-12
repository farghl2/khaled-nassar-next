import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { pool, signIn, staff } from "./support/staff";

/**
 * Spec 08 · Static pages (A-SITE-05, R-PAGE-01…04). Creates its own custom page and removes it at the
 * end; publishing changes the shared footer, so the flow runs on the desktop project only. The phone
 * project checks the public corrections log and a published page's layout.
 */
const SLUG = "e2e-how-we-check";
const RENAMED = "e2e-how-we-verify";

async function removeTestPages() {
  await pool.query("DELETE FROM page_revision WHERE page_id IN (SELECT id FROM page WHERE slug IN ($1, $2) OR published->>'slug' IN ($1, $2))", [SLUG, RENAMED]);
  await pool.query("DELETE FROM page WHERE slug IN ($1, $2) OR published->>'slug' IN ($1, $2)", [SLUG, RENAMED]);
  await pool.query("DELETE FROM redirect WHERE from_path IN ($1, $2)", [`/ar/${SLUG}`, `/en/${SLUG}`]);
}

test.describe("settings: static pages", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(({ isMobile }) => isMobile, "Publishes a page into the shared footer: desktop only");
  test.beforeAll(removeTestPages);
  test.afterAll(removeTestPages);

  test("create a page, publish it in both languages, see it in the footer, rename it, delete it", async ({ page, context, baseURL }) => {
    await signIn(context, await staff(["sitePages"]), baseURL!);
    await page.goto("/dashboard/settings/pages");
    // The list has no form field, so waitForHydration would wait forever; its links work before hydration.

    // The built-in pages are listed; required ones say so.
    await expect(page.getByTestId("page-row").filter({ hasText: "سياسة الخصوصية" })).toContainText("مطلوبة");

    await page.getByRole("link", { name: "صفحة جديدة" }).click();
    await page.locator("#titleAr").fill("كيف نتحقق");
    await page.locator("#titleEn").fill("How we check");
    await page.locator("#slug").fill(SLUG);
    await page.getByRole("button", { name: "أنشئ الصفحة" }).click();
    await expect(page).toHaveURL(/\/dashboard\/settings\/pages\/[0-9a-f-]+$/);
    await waitForHydration(page);

    // Publishing an empty page is refused with the missing text named.
    await page.getByRole("button", { name: "انشر" }).click();
    await expect(page.locator("#bodyAr")).toHaveAttribute("aria-invalid", "true");

    await page.getByRole("textbox", { name: "نص الصفحة بالعربي" }).click();
    await page.keyboard.type("نتأكد من كل خبر من مصدرين.");
    await page.getByRole("button", { name: "إنجليزي" }).click();
    await page.getByRole("textbox", { name: "نص الصفحة بالإنجليزي" }).click();
    await page.keyboard.type("We confirm every story with two sources.");
    await page.getByRole("button", { name: "انشر" }).click();
    await expect(page.getByText("منشورة", { exact: true })).toBeVisible();

    // The public page is complete HTML with its last-updated date and WebPage JSON-LD.
    const response = await page.request.get(`/ar/${SLUG}`);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain("نتأكد من كل خبر من مصدرين.");
    expect(html).toContain("آخر تحديث");
    expect(html).toContain('"@type":"WebPage"');
    await page.goto(`/en/${SLUG}`);
    await expect(page.getByRole("heading", { level: 1, name: "How we check" })).toBeVisible();
    await expect(page.getByRole("contentinfo").getByRole("link", { name: "How we check" })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    // A new address applies at the next publish, and the old one redirects to it.
    await page.goBack();
    await page.goto("/dashboard/settings/pages");
    await page.getByTestId("page-row").filter({ hasText: "كيف نتحقق" }).click();
    await waitForHydration(page);
    await page.locator("#slug").fill(RENAMED);
    await page.getByRole("button", { name: "انشر" }).click();
    await expect(page.getByText("انتشرت الصفحة")).toBeVisible();
    const old = await page.request.get(`/ar/${SLUG}`, { maxRedirects: 0 });
    expect(old.status()).toBe(308);
    expect(old.headers().location).toContain(`/ar/${RENAMED}`);

    // Custom pages can be deleted; the address then answers 404.
    await page.getByRole("button", { name: "احذف الصفحة" }).click();
    await page.getByRole("button", { name: "إي، احذفها" }).click();
    await expect(page).toHaveURL(/\/dashboard\/settings\/pages$/);
    expect((await page.request.get(`/ar/${RENAMED}`)).status()).toBe(404);
  });

  test("required pages have no Delete or Unpublish", async ({ page, context, baseURL }) => {
    await signIn(context, await staff(["sitePages"]), baseURL!);
    await page.goto("/dashboard/settings/pages");
    await page.getByTestId("page-row").filter({ hasText: "السياسة التحريرية" }).click();
    await waitForHydration(page);
    await expect(page.getByRole("button", { name: "احذف الصفحة" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "أوقف النشر" })).toHaveCount(0);
  });
});

test.describe("public: corrections log and unknown pages", () => {
  test("the corrections log answers in both languages, with an empty state when there are none", async ({ page }) => {
    await page.goto("/en/corrections");
    await expect(page.getByRole("heading", { level: 1, name: "Corrections" })).toBeVisible();
    // The first view and the streamed view of the list can both be in the page: count only what shows.
    const rows = page.locator("main ol li").filter({ visible: true });
    if ((await rows.count()) === 0) await expect(page.getByText("No corrections yet").filter({ visible: true })).toBeVisible();
    await expect(page.getByRole("contentinfo").getByRole("link", { name: "Corrections" })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });

  test("an unknown or draft page answers 404", async ({ page }) => {
    // Partial prefetching can answer an unknown URL 200 first and stream the not-found page (ADR 015), so the
    // check is the not-found page's noindex, not only the status.
    const notFound = async (path: string) => {
      const response = await page.request.get(path);
      if (response.status() === 404) return;
      expect(await response.text()).toMatch(/<meta name="robots" content="noindex/);
    };
    await notFound("/ar/no-such-page-here");
    // Seeded as a draft by db:sync-catalog until the journalist publishes it.
    const contact = await pool.query<{ status: string }>("SELECT status FROM page WHERE kind = 'contact'");
    if (contact.rows[0]?.status !== "published") await notFound("/ar/contact");
  });
});
