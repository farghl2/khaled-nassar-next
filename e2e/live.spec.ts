import crypto from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { pool, signIn, staff } from "./support/staff";

/**
 * Spec 06 · Live coverage, end to end (F-J10 + R-LIVE-02, §9): the journalist starts coverage pointing the banner
 * and posts from the phone layout; a reader on the live page sees "{n} new updates" within 30 seconds, inserts
 * them, filters key updates, sees "Updated" on an edited one; ending stops the polling. Offline stops it too.
 * The desktop project covers an English coverage and the 390 px phone an Arabic one; the dashboard is Arabic.
 */
type Language = "ar" | "en";
const languageOf = (testInfo: TestInfo): Language => (testInfo.project.name === "phone" ? "ar" : "en");

const PUBLIC = {
  ar: { live: "قاعد يصير الحين", ended: "خلصت التغطية", keyOnly: "المهم بس", all: "الكل", edited: "تحدّث", newUpdates: /2 تحديثات جديدة/, offline: "انقطع النت" },
  en: { live: "Happening now", ended: "Coverage ended", keyOnly: "Key only", all: "All", edited: "Updated", newUpdates: /2 new updates/, offline: "You're offline" },
} as const;
const LANGUAGE_CHIP = { ar: "العربي", en: "الإنجليزي" } as const;

/** Counts the reader's polls of the live endpoint. */
function countPolls(page: Page, slug: string) {
  const seen = { count: 0 };
  page.on("request", (request) => {
    if (request.url().includes(`/api/public/live/${slug}?`)) seen.count += 1;
  });
  return seen;
}

/** Starts coverage from the dashboard form, pointing the banner here; returns the console's coverage id. */
async function startCoverage(page: Page, language: Language, slug: string, title: string): Promise<string> {
  await page.goto("/dashboard/live/new");
  await waitForHydration(page);
  await page.getByRole("group", { name: "اللغة" }).getByRole("button", { name: LANGUAGE_CHIP[language] }).click();
  await page.getByLabel("العنوان").fill(title);
  await page.getByLabel("الرابط بالإنجليزي").fill(slug);
  await page.getByLabel("الملخص المثبّت").fill(language === "ar" ? "المجلس يناقش الميزانية الحين." : "The Assembly is debating the budget now.");
  await page.getByRole("switch", { name: /حط بانر العاجل/ }).click();
  await page.getByRole("button", { name: "ابدأ التغطية" }).click();
  await page.waitForURL(/\/dashboard\/live\/[0-9a-f-]{36}$/);
  return page.url().split("/").at(-1)!;
}

async function postUpdate(page: Page, text: string, key = false) {
  await page.getByLabel("نص التحديث").fill(text);
  if (key) await page.getByRole("switch", { name: "تحديث مهم" }).click();
  await page.getByRole("button", { name: "انشر التحديث" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: text })).toBeVisible({ timeout: 15_000 });
}

test.describe("live coverage", () => {
  test.describe.configure({ mode: "serial" });

  test.afterAll(async () => {
    await pool.query("DELETE FROM breaking_alert WHERE live_coverage_id IN (SELECT id FROM live_coverage WHERE slug LIKE 'e2e-live-%')");
  });

  test("F-J10 + R-LIVE-02: start with the banner, post, reader gets the notice, key filter, edit, end stops polling", async ({ page, context, browser, baseURL }, testInfo) => {
    test.setTimeout(180_000);
    const language = languageOf(testInfo);
    const words = PUBLIC[language];
    await signIn(context, await staff("owner"), baseURL!);
    const tag = crypto.randomUUID().slice(0, 8);
    const slug = `e2e-live-${tag}`;
    const id = await startCoverage(page, language, slug, language === "ar" ? `جلسة للتجربة ${tag}` : `Test session ${tag}`);

    // The banner points here (spec 06 §2.6).
    const { rows } = await pool.query<{ n: string }>("SELECT count(*) AS n FROM breaking_alert WHERE live_coverage_id = $1", [id]);
    expect(Number(rows[0]?.n)).toBe(1);

    // A reader opens the page in another browser.
    const readerContext = await browser.newContext({ viewport: page.viewportSize() ?? undefined });
    const reader = await readerContext.newPage();
    const polls = countPolls(reader, slug);
    await reader.goto(`/${language}/live/${slug}`);
    await expect(reader.getByText(words.live, { exact: true })).toBeVisible();
    // Script text isn't matched by `hasText`: read it as the brief suite does.
    const jsonLd = (await reader.locator('script[type="application/ld+json"]').allTextContents()).map((text) => JSON.parse(text) as { "@type"?: string });
    expect(jsonLd.filter((data) => data["@type"] === "LiveBlogPosting")).toHaveLength(1);
    const axe = await new AxeBuilder({ page: reader }).analyze();
    expect(axe.violations, JSON.stringify(axe.violations.map((v) => v.id))).toEqual([]);

    // Two updates from the console → the reader sees "2 new updates" within 30 seconds, and inserts them.
    await postUpdate(page, "first update");
    await postUpdate(page, "key update", true);
    const notice = reader.getByRole("button", { name: words.newUpdates });
    // A poll may land between the two posts ("1 new update"); the next one, 20 s later, shows both.
    await expect(notice).toBeVisible({ timeout: 50_000 });
    await notice.click();
    await expect(reader.getByText("key update")).toBeVisible();
    await expect(reader.getByText("first update")).toBeVisible();

    // "Key only" keeps the key update, in the URL.
    await reader.getByRole("button", { name: words.keyOnly, exact: true }).click();
    await expect(reader).toHaveURL(/[?&]key=1/);
    await expect(reader.getByText("first update")).toHaveCount(0);
    await reader.getByRole("button", { name: words.all, exact: true }).click();

    // Editing an update shows "Updated" to the reader, in place.
    await page.getByRole("listitem").filter({ hasText: "first update" }).getByRole("button", { name: "خيارات التحديث" }).click();
    await page.getByRole("menuitem", { name: "عدّل" }).click();
    // The console's composer has the same label until the navigation ends: wait for the form page.
    await page.waitForURL(new RegExp(`/dashboard/live/${id}/updates/[0-9a-f-]{36}/edit$`));
    await page.locator("#live-edit-text").fill("first update, corrected");
    await page.getByRole("button", { name: "احفظ" }).click();
    await page.waitForURL(new RegExp(`/dashboard/live/${id}$`));
    await expect(reader.getByText("first update, corrected")).toBeVisible({ timeout: 35_000 });
    await expect(reader.getByText(words.edited, { exact: true })).toBeVisible();

    // Ending: the reader shows "Coverage ended" and stops asking.
    await page.getByRole("button", { name: "أنهِ التغطية" }).click();
    await page.getByRole("button", { name: "إيه، أنهِها" }).click();
    await expect(page.getByText(/خلصت التغطية/).first()).toBeVisible();
    await expect(reader.getByText(words.ended, { exact: true })).toBeVisible({ timeout: 35_000 });
    const afterEnd = polls.count;
    await reader.waitForTimeout(25_000);
    expect(polls.count).toBe(afterEnd);
    await readerContext.close();
  });

  test("offline on the live page: the offline line shows and polling stops; back online it resumes", async ({ page, context, browser, baseURL }, testInfo) => {
    test.setTimeout(120_000);
    const language = languageOf(testInfo);
    await signIn(context, await staff("owner"), baseURL!);
    const slug = `e2e-live-${crypto.randomUUID().slice(0, 8)}`;
    await startCoverage(page, language, slug, language === "ar" ? "تغطية بدون نت" : "Offline coverage test");

    const readerContext = await browser.newContext();
    const reader = await readerContext.newPage();
    const polls = countPolls(reader, slug);
    await reader.goto(`/${language}/live/${slug}`);
    await expect(reader.getByText(PUBLIC[language].live, { exact: true })).toBeVisible();
    await readerContext.setOffline(true);
    await expect(reader.getByText(PUBLIC[language].offline)).toBeVisible();
    const offlineCount = polls.count;
    await reader.waitForTimeout(25_000);
    expect(polls.count).toBe(offlineCount);

    await readerContext.setOffline(false);
    await expect(reader.getByText(PUBLIC[language].offline)).toHaveCount(0);
    await expect.poll(() => polls.count, { timeout: 10_000 }).toBeGreaterThan(offlineCount);
    await readerContext.close();
  });
});
