import crypto from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { pool, signIn, staff } from "./support/staff";

/**
 * Spec 06 · The lead-story pin, end to end (R-HOME-04, §2.12): the journalist pins an article and it leads the
 * home page; removing the pin brings back the newest article; a pin that ends falls back with no job run
 * (ADR 016). One pin per language, so the desktop project pins in English and the 390 px phone in Arabic;
 * both run at the same time. The dashboard is Arabic for these staff members.
 */
type Language = "ar" | "en";
const languageOf = (testInfo: TestInfo): Language => (testInfo.project.name === "phone" ? "ar" : "en");

/** The home page's lead story region and the dashboard card of each language. */
const HOME_LEAD = { ar: "الخبر الرئيسي", en: "Lead story" } as const;
const CARD = { ar: "العربي", en: "الإنجليزي" } as const;
const HEADLINES = {
  ar: (tag: string) => `خبر رئيسي للتجربة ${tag}`,
  en: (tag: string) => `Lead story test ${tag}`,
} as const;

type Article = { id: string; title: string };

/** A section of its own: quick publish needs one, and other suites delete sections. */
async function newSection(): Promise<string> {
  const id = crypto.randomUUID();
  const suffix = id.slice(0, 8);
  await pool.query(
    `INSERT INTO section (id, slug, name_ar, name_en, name_ar_key, name_en_key, menu_position, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, (SELECT COALESCE(MAX(menu_position), 0) + 1 FROM section), now(), now())`,
    [id, `e2e-lead-${suffix}`, `قسم ${suffix}`, `Section ${suffix}`, `قسم ${suffix}`, `section ${suffix}`],
  );
  return id;
}

/**
 * Publishes an article in the language through spec 03's quick publish, with the breaking checklist answered
 * safely. Publishing also refreshes the language's article lists, which the lead story is tagged with.
 */
async function publishArticle(page: Page, baseURL: string, language: Language, sectionId: string): Promise<Article> {
  const questions = (await (await page.request.get("/api/articles/checklist-questions")).json()) as {
    data: { id: string; riskyAnswer: "yes" | "no" | null; inBreakingChecklist: boolean; isActive: boolean }[];
  };
  const checklist = questions.data.filter((q) => q.isActive && q.inBreakingChecklist).map((q) => ({ questionId: q.id, answer: q.riskyAnswer === "no" }));
  const tag = crypto.randomUUID().slice(0, 8);
  const title = HEADLINES[language](tag);
  const response = await page.request.post("/api/articles/quick", {
    headers: { Origin: baseURL },
    data: { clientId: crypto.randomUUID(), language, headline: title, sectionId, slug: `e2e-lead-${tag}`, checklist },
  });
  expect(response.ok(), await response.text()).toBe(true);
  const { data } = (await response.json()) as { data: { id: string } };
  // Quick publish is breaking news, so it also turned the breaking bar on (spec 06): take it off at once so it
  // covers no other suite's page.
  await pool.query("DELETE FROM breaking_alert WHERE article_id = $1", [data.id]);
  return { id: data.id, title };
}

const homeLead = (page: Page, language: Language): Locator => page.getByRole("region", { name: HOME_LEAD[language] });

/** The home page is cached and refreshed by tag or at the pin's end; reload until the lead story is the expected one. */
async function expectHomeLead(page: Page, language: Language, expected: { is: Article } | { isNot: Article }, timeout = 30_000) {
  await expect(async () => {
    await page.goto(`/${language}`);
    const lead = homeLead(page, language);
    await expect(lead).toBeVisible({ timeout: 2_000 });
    if ("is" in expected) await expect(lead).toContainText(expected.is.title, { timeout: 1_000 });
    else await expect(lead).not.toContainText(expected.isNot.title, { timeout: 1_000 });
  }).toPass({ timeout });
}

/** No horizontal scroll, 44 px targets on the phone, no axe violations (CLAUDE.md, R-UX). */
async function expectUsable(page: Page, where: string, isMobile: boolean, scope = "main") {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `horizontal scroll on ${where}`).toBeLessThanOrEqual(0);
  if (isMobile) {
    const small = await page.locator(scope).first().evaluate((root) =>
      [...root.querySelectorAll<HTMLElement>("a, button, input, textarea, [role=button]")]
        .filter((element) => element.offsetParent !== null)
        .map((element) => ({ box: element.getBoundingClientRect(), name: (element.textContent ?? element.getAttribute("aria-label") ?? "").trim().slice(0, 30) }))
        .filter(({ box }) => box.width > 0 && (box.height < 44 || box.width < 44))
        .map(({ box, name }) => `${name} ${Math.round(box.width)}x${Math.round(box.height)}`),
    );
    expect(small, `targets under 44 px on ${where}`).toEqual([]);
  }
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).include(scope).exclude("[data-sonner-toast]").analyze();
  expect(axe.violations, where).toEqual([]);
}

test.describe("lead story pin", () => {
  test.describe.configure({ mode: "serial" });

  test.afterAll(async () => {
    // Leave no pin behind for other suites that read the home page.
    await pool.query("DELETE FROM home_pin WHERE article_id IN (SELECT a.id FROM article a WHERE a.slug LIKE 'e2e-lead-%')");
  });

  test("R-HOME-04: pin an article from the editor's shortcut, see it lead the home page, remove it and see the newest again", async ({ page, context, baseURL, isMobile }, testInfo) => {
    test.setTimeout(120_000);
    const language = languageOf(testInfo);
    await pool.query("DELETE FROM home_pin WHERE language = $1", [language]);
    await signIn(context, await staff("owner"), baseURL!);
    const sectionId = await newSection();
    const older = await publishArticle(page, baseURL!, language, sectionId);
    await publishArticle(page, baseURL!, language, sectionId); // newer than `older`
    await expectHomeLead(page, language, { isNot: older });

    // "Pin as lead story" in the editor opens the page with the article chosen.
    await page.goto(`/dashboard/articles/${older.id}/${language}`);
    await waitForHydration(page);
    await page.getByRole("button", { name: "إجراءات ثانية" }).click();
    await page.getByRole("menuitem", { name: "ثبّته خبر رئيسي" }).click();
    await page.waitForURL(new RegExp(`/dashboard/settings/navigation/lead-story\\?language=${language}&article=${older.id}$`));
    await waitForHydration(page);
    const card = page.getByRole("region", { name: CARD[language] });
    await expect(card.getByText("الرئيسية تعرض أحدث خبر")).toBeVisible();
    await expect(card.getByText(`اخترت: ${older.title}`)).toBeVisible();
    await expectUsable(page, "/dashboard/settings/navigation/lead-story", isMobile);

    await card.getByRole("button", { name: "6 ساعات", exact: true }).click();
    const pinned = page.waitForResponse((response) => response.request().method() === "PUT" && response.url().endsWith(`/api/settings/lead-stories/${language}`));
    await card.getByRole("button", { name: "ثبّت الخبر" }).click();
    expect((await pinned).ok()).toBe(true);
    await expect(card.getByText("المثبّت الحين")).toBeVisible();
    await expect(card.getByText("ينتهي بعد 6 ساعات")).toBeVisible();

    await expectHomeLead(page, language, { is: older });
    await expectUsable(page, `/${language} lead story`, isMobile, `section[aria-labelledby="home-lead"]`);

    // The Navigation screen shows the pin, and "Change" opens the page again.
    await page.goto("/dashboard/settings/navigation");
    await waitForHydration(page);
    await expect(page.getByText(older.title)).toBeVisible();
    await page.getByRole("link", { name: "غيّر الخبر الرئيسي" }).click();
    await page.waitForURL(/\/dashboard\/settings\/navigation\/lead-story$/);
    await waitForHydration(page);

    // "Remove pin" asks in the page first.
    const sameCard = page.getByRole("region", { name: CARD[language] });
    await sameCard.getByRole("button", { name: "شيل التثبيت" }).click();
    await expect(sameCard.getByRole("alertdialog")).toBeVisible();
    await sameCard.getByRole("button", { name: "إيه، شيله" }).click();
    await expect(sameCard.getByText("الرئيسية تعرض أحدث خبر")).toBeVisible();

    // The newest article leads again (other suites may publish newer ones meanwhile, never `older`).
    await expectHomeLead(page, language, { isNot: older });
    const { rows } = await pool.query<{ count: number }>("SELECT count(*)::int AS count FROM home_pin WHERE language = $1", [language]);
    expect(rows[0]!.count).toBe(0);
  });

  test("ADR 016: a pin that ends falls back to the newest article with no job run", async ({ page, context, baseURL }, testInfo) => {
    test.setTimeout(180_000);
    const language = languageOf(testInfo);
    const ownerToken = await staff("owner");
    await signIn(context, ownerToken, baseURL!);
    const sectionId = await newSection();
    const pinnedArticle = await publishArticle(page, baseURL!, language, sectionId);

    // Seeded straight into the database, ending in a minute: shorter than the page allows, and nothing will
    // remove it. The next publish refreshes the home page, which then caches the lead story until the pin ends.
    await pool.query(
      `INSERT INTO home_pin (language, article_id, pinned_until, created_at) VALUES ($1, $2, now() + interval '60 seconds', now())
       ON CONFLICT (language) DO UPDATE SET article_id = EXCLUDED.article_id, pinned_until = EXCLUDED.pinned_until, created_at = EXCLUDED.created_at`,
      [language, pinnedArticle.id],
    );
    await publishArticle(page, baseURL!, language, sectionId);
    await expectHomeLead(page, language, { is: pinnedArticle }, 20_000);

    // No cron route is called: the pin simply stops being in effect and the cached page ends with it.
    await expectHomeLead(page, language, { isNot: pinnedArticle }, 120_000);
    const { rows } = await pool.query<{ count: number }>("SELECT count(*)::int AS count FROM home_pin WHERE language = $1 AND article_id = $2", [language, pinnedArticle.id]);
    expect(rows[0]!.count, "the ended pin is still stored: reads decide").toBe(1);
  });
});
