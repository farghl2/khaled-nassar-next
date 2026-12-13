import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { pool, signIn, staff } from "./support/staff";

/**
 * Spec 06 · The daily brief, end to end: the journalist writes and publishes today's brief (F-J08), and a
 * reader opens it, an empty day and the archive (F-R05). One brief per language and day, so the desktop
 * project writes the English brief and the 390 px phone the Arabic one; both run at the same time.
 */
const kuwaitToday = () => new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
const languageOf = (testInfo: TestInfo) => (testInfo.project.name === "phone" ? "ar" : "en");

const STORIES = {
  ar: [
    { what: "مجلس الوزراء أقرّ اللائحة التنفيذية لقانون الإعلام", why: "لو عندك حساب إخباري تحتاج ترخيص" },
    { what: "إغلاق جزئي للدائري الخامس أسبوعين", why: "خطط طريقك الصبح" },
    { what: "البنك المركزي ثبّت سعر الخصم", why: "أقساط القروض ما بتتغير" },
  ],
  en: [
    { what: "Cabinet approves the media law regulations", why: "News accounts need a licence" },
    { what: "Part of the Fifth Ring Road closes for two weeks", why: "Plan your morning route" },
    { what: "The central bank holds its discount rate", why: "Loan payments stay the same" },
  ],
} as const;

const READER = {
  ar: { missing: "ما في موجز لهذا اليوم", archive: "أرشيف الموجز", whatHappened: "شنو صار؟" },
  en: { missing: "No brief for this day", archive: "Brief archive", whatHappened: "What happened" },
} as const;

/** Today's brief in this language starts from nothing on every run (and retry). */
async function removeTodaysBrief(language: "ar" | "en") {
  await pool.query("DELETE FROM daily_brief WHERE language = $1 AND brief_date = $2::date", [language, kuwaitToday()]);
}

/** No horizontal scroll, 44 px targets on the phone, no axe violations (CLAUDE.md, R-UX). */
async function expectUsable(page: Page, where: string, isMobile: boolean) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `horizontal scroll on ${where}`).toBeLessThanOrEqual(0);
  if (isMobile) {
    const small = await page.locator("main").evaluate((main) =>
      [...main.querySelectorAll<HTMLElement>("a, button, input, textarea, [role=button]")]
        .filter((element) => element.offsetParent !== null)
        .map((element) => ({ box: element.getBoundingClientRect(), name: (element.textContent ?? element.getAttribute("aria-label") ?? "").trim().slice(0, 30) }))
        .filter(({ box }) => box.width > 0 && (box.height < 44 || box.width < 44))
        .map(({ box, name }) => `${name} ${Math.round(box.width)}x${Math.round(box.height)}`),
    );
    expect(small, `targets under 44 px on ${where}`).toEqual([]);
  }
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).include("main").exclude("[data-sonner-toast]").analyze();
  expect(axe.violations, where).toEqual([]);
}

/** Public pages are cached by tag and refreshed after each change; reload until the change shows. */
async function expectOnSite(page: Page, path: string, text: string) {
  await expect(async () => {
    await page.goto(path);
    await expect(page.getByText(text).first()).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
}

test.describe("daily brief", () => {
  test.describe.configure({ mode: "serial" });

  test("F-J08: the journalist writes today's brief with three stories, answers the checklist and publishes", async ({ page, context, baseURL, isMobile }, testInfo) => {
    const language = languageOf(testInfo);
    await removeTodaysBrief(language);
    await signIn(context, await staff(["brief"]), baseURL!);

    await page.goto("/dashboard/brief");
    await waitForHydration(page);
    await expectUsable(page, "/dashboard/brief", isMobile);
    await page.getByRole("button", { name: `موجز اليوم · ${language === "ar" ? "عربي" : "إنجليزي"}` }).click();
    await page.waitForURL(/\/dashboard\/brief\/[0-9a-f-]{36}$/);
    await waitForHydration(page);
    await expect(page.getByText("يحتاج 3 أخبار كاملة بعد عشان تنشر.")).toBeVisible();

    // Autosave sends the stories 2 seconds after the last change; the last save carries all three.
    const saved = page.waitForResponse((response) => response.request().method() === "PATCH" && /\/api\/briefs\/[0-9a-f-]{36}$/.test(response.url()) && response.ok() && (response.request().postData() ?? "").includes(STORIES[language][2].why));
    for (const [index, story] of STORIES[language].entries()) {
      await page.getByRole("button", { name: "أضف خبر" }).click();
      await page.getByLabel("شنو صار؟", { exact: true }).nth(index).fill(story.what);
      await page.getByLabel("ليش يهمك؟", { exact: true }).nth(index).fill(story.why);
    }
    await saved;
    await expect(page.getByRole("status").filter({ hasText: /^محفوظ$/ })).toBeVisible();
    await expectUsable(page, "/dashboard/brief/[id]", isMobile);

    // Reorder: the third story moves up to second.
    await page.getByRole("button", { name: "طلّع الخبر 3 فوق" }).click();
    await expect(page.getByLabel("شنو صار؟", { exact: true }).nth(1)).toHaveValue(STORIES[language][2].what);

    await page.getByRole("button", { name: "انشر الحين" }).click();
    const checklist = page.getByRole("dialog");
    await expect(checklist).toBeVisible();
    for (const group of await checklist.getByRole("group").all()) await group.getByRole("button", { name: "لا" }).click();
    await checklist.getByRole("button", { name: /^(انشر الحين|أأكد النشر)$/ }).click();

    await expect(page.getByText("نزل الموجز")).toBeVisible();
    await expect(page.getByRole("button", { name: "انسخ نص الواتساب" })).toBeVisible();
    await expect(page.getByRole("link", { name: "افتح صفحة الموجز" })).toHaveAttribute("href", new RegExp(`/${language}/brief/${kuwaitToday()}$`));

    await expectOnSite(page, `/${language}/brief/${kuwaitToday()}`, STORIES[language][0].what);
  });

  test("F-R05: the reader opens today's brief, a day with no brief (404 with the archive), and the archive", async ({ page, isMobile }, testInfo) => {
    const language = languageOf(testInfo);
    const words = READER[language];

    await expectOnSite(page, `/${language}/brief`, STORIES[language][0].what);
    await expect(page.getByRole("heading", { level: 2, name: STORIES[language][0].what })).toBeVisible();
    await expect(page.getByText(words.whatHappened).first()).toBeVisible();
    const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(jsonLd.some((text) => text.includes('"NewsArticle"') && text.includes("SpeakableSpecification"))).toBe(true);
    await expectUsable(page, `/${language}/brief`, isMobile);

    const missing = await page.goto(`/${language}/brief/2026-01-02`);
    expect(missing?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: words.missing })).toBeVisible();
    await expect(page.locator(`a[href="/${language}/brief/${kuwaitToday()}"]`).first()).toBeVisible();

    await page.goto(`/${language}/brief/archive`);
    await expect(page.getByRole("heading", { level: 1, name: words.archive })).toBeVisible();
    await expect(page.locator(`a[href="/${language}/brief/${kuwaitToday()}"]`).first()).toBeVisible();
    await expectUsable(page, `/${language}/brief/archive`, isMobile);
  });

  test("the usual time lives in Settings, with the note that each brief can change it", async ({ page, context, baseURL, isMobile }) => {
    await signIn(context, await staff(["brief"]), baseURL!);
    await page.goto("/dashboard/settings/brief");
    await waitForHydration(page);
    await expect(page.getByLabel("وقت الموجز المعتاد")).toHaveValue(/^\d{2}:\d{2}$/);
    await expect(page.getByText("تقدر تغيّر الوقت لكل موجز")).toBeVisible();
    await expectUsable(page, "/dashboard/settings/brief", isMobile);
  });
});
