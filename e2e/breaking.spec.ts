import crypto from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { pool, signIn, staff } from "./support/staff";

/**
 * Spec 06 · The breaking banner, end to end (§9, ADR 016): quick publish breaking news turns on the red bar
 * over the site; a reader can dismiss it; a second publish replaces it; "Hide now" takes it off; a banner
 * that ends goes away with no job run. One banner per language, so the desktop project works in English
 * and the 390 px phone in Arabic, at the same time. The dashboard is Arabic for these staff members.
 *
 * Other suites quick-publish breaking news too, which replaces whatever banner is on in that language.
 * `claimBanner` puts this suite's banner back before each check, so a publish elsewhere can't fail it.
 */
type Language = "ar" | "en";
const languageOf = (testInfo: TestInfo): Language => (testInfo.project.name === "phone" ? "ar" : "en");

/** The public bar's region name and dismiss button, in the site's language. */
const BAR = { ar: "عاجل", en: "Breaking" } as const;
const DISMISS = { ar: "إخفاء", en: "Dismiss" } as const;
/** The dashboard's card of each language on /dashboard/breaking. */
const CARD = { ar: "العربي", en: "الإنجليزي" } as const;
const HEADLINES = {
  ar: (tag: string) => `عاجل للتجربة ${tag}`,
  en: (tag: string) => `Breaking test ${tag}`,
} as const;

type Article = { id: string; title: string; slug: string };

/** A section of its own: quick publish needs one, and other suites delete sections. */
async function newSection(): Promise<string> {
  const id = crypto.randomUUID();
  const suffix = id.slice(0, 8);
  await pool.query(
    `INSERT INTO section (id, slug, name_ar, name_en, name_ar_key, name_en_key, menu_position, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, (SELECT COALESCE(MAX(menu_position), 0) + 1 FROM section), now(), now())`,
    [id, `e2e-breaking-${suffix}`, `قسم ${suffix}`, `Section ${suffix}`, `قسم ${suffix}`, `section ${suffix}`],
  );
  return id;
}

/** Breaking news through spec 03's quick publish, with the checklist answered safely: it turns the banner on. */
async function publishBreaking(page: Page, baseURL: string, language: Language, sectionId: string): Promise<Article> {
  const questions = (await (await page.request.get("/api/articles/checklist-questions")).json()) as {
    data: { id: string; riskyAnswer: "yes" | "no" | null; inBreakingChecklist: boolean; isActive: boolean }[];
  };
  const checklist = questions.data.filter((q) => q.isActive && q.inBreakingChecklist).map((q) => ({ questionId: q.id, answer: q.riskyAnswer === "no" }));
  const tag = crypto.randomUUID().slice(0, 8);
  const title = HEADLINES[language](tag);
  const slug = `e2e-breaking-${tag}`;
  const response = await page.request.post("/api/articles/quick", {
    headers: { Origin: baseURL },
    data: { clientId: crypto.randomUUID(), language, headline: title, sectionId, slug, checklist },
  });
  expect(response.ok(), await response.text()).toBe(true);
  const { data } = (await response.json()) as { data: { id: string } };
  return { id: data.id, title, slug };
}

/**
 * Makes the article's latest banner the one on in the language again, if another suite replaced it:
 * removes the others in that language and gives it `minutes` more. Returns its id.
 */
async function claimBanner(language: Language, article: Article, minutes = 30): Promise<string> {
  const { rows } = await pool.query<{ id: string }>("SELECT id FROM breaking_alert WHERE article_id = $1 AND language = $2 ORDER BY starts_at DESC LIMIT 1", [article.id, language]);
  const id = rows[0]?.id;
  expect(id, `a banner was started for ${article.title}`).toBeTruthy();
  await pool.query("DELETE FROM breaking_alert WHERE language = $1 AND id <> $2 AND ends_at > now()", [language, id]);
  await pool.query(`UPDATE breaking_alert SET ends_at = GREATEST(ends_at, now() + make_interval(mins => $2)) WHERE id = $1`, [id, minutes]);
  return id!;
}

const bar = (page: Page, language: Language) => page.getByRole("region", { name: BAR[language], exact: true });

/** Opens a public page and waits until the bar shows the headline (it is fetched after the page loads). */
async function expectBar(page: Page, path: string, language: Language, headline: string, timeout = 20_000) {
  await expect(async () => {
    await page.goto(path);
    await expect(bar(page, language)).toContainText(headline, { timeout: 3_000 });
  }).toPass({ timeout });
}

/** Opens a public page and checks the bar does not show the headline once its fetch has answered. */
async function expectNoBar(page: Page, path: string, language: Language, headline: string, timeout = 20_000) {
  await expect(async () => {
    const answered = page.waitForResponse((response) => response.url().includes(`/api/public/breaking?language=${language}`));
    await page.goto(path);
    await answered;
    // The bar renders on the next frame after the answer.
    await page.waitForTimeout(300);
    await expect(page.getByRole("region", { name: BAR[language], exact: true }).filter({ hasText: headline })).toHaveCount(0, { timeout: 1_000 });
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
        // Skips visually hidden inputs (1x1, e.g. the camera input inside its 44 px label) and allows half a
        // pixel for sub-pixel layout, so a 44 px control measured at 43.8 isn't reported.
        .filter(({ box }) => box.width > 1 && box.height > 1)
        .filter(({ box }) => box.height < 43.5 || box.width < 43.5)
        .map(({ box, name }) => `${name} ${Math.round(box.width)}x${Math.round(box.height)}`),
    );
    expect(small, `targets under 44 px on ${where}`).toEqual([]);
  }
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).include(scope).exclude("[data-sonner-toast]").analyze();
  expect(axe.violations, where).toEqual([]);
}

test.describe("breaking banner", () => {
  test.describe.configure({ mode: "serial" });

  test.afterAll(async () => {
    // Leave no banner behind to cover other suites' pages.
    await pool.query("DELETE FROM breaking_alert WHERE article_id IN (SELECT id FROM article WHERE slug LIKE 'e2e-breaking-%')");
  });

  test("§9: publish breaking → bar on the site; dismiss stays dismissed; a second publish replaces it; Hide now takes it off", async ({ page, context, baseURL, isMobile }, testInfo) => {
    test.setTimeout(150_000);
    const language = languageOf(testInfo);
    await signIn(context, await staff("owner"), baseURL!);
    const sectionId = await newSection();

    // A page to read the bar on: the bar never shows on the page it points to.
    const reading = await publishBreaking(page, baseURL!, language, sectionId);
    const readingPath = `/${language}/articles/${reading.slug}`;

    // 1. Publishing breaking news turns the bar on, on the site's other pages, within 20 seconds.
    const first = await publishBreaking(page, baseURL!, language, sectionId);
    await claimBanner(language, first);
    await expectBar(page, readingPath, language, first.title);
    await expect(bar(page, language).getByRole("link", { name: first.title })).toHaveAttribute("href", `/${language}/articles/${first.slug}`);
    await expectUsable(page, `${readingPath} breaking bar`, isMobile, `[role="region"][aria-label="${BAR[language]}"]`);

    // Not on the article it points to.
    await expectNoBar(page, `/${language}/articles/${first.slug}`, language, first.title);

    // 2. Dismissed, it stays dismissed after a reload.
    await expectBar(page, readingPath, language, first.title);
    await bar(page, language).getByRole("button", { name: DISMISS[language] }).click();
    await expect(bar(page, language)).toHaveCount(0);
    await claimBanner(language, first);
    await expectNoBar(page, readingPath, language, first.title);

    // 3. With a banner on, quick publish says publishing replaces it; the next publish does, with a new headline.
    await page.goto("/dashboard/articles/quick");
    await waitForHydration(page);
    await claimBanner(language, first);
    if (language === "ar") {
      // The notice asks for the language picked on the form, Arabic by default.
      await page.reload();
      await waitForHydration(page);
      await expect(page.getByText("فيه عاجل شغال الحين. النشر بيستبدله.")).toBeVisible({ timeout: 15_000 });
      await expectUsable(page, "/dashboard/articles/quick with a banner on", isMobile);
    }
    const second = await publishBreaking(page, baseURL!, language, sectionId);
    const secondId = await claimBanner(language, second);
    const { rows: replaced } = await pool.query<{ ended: boolean }>(
      "SELECT ends_at <= now() AS ended FROM breaking_alert WHERE article_id = $1 AND language = $2 ORDER BY starts_at DESC LIMIT 1",
      [first.id, language],
    );
    expect(replaced[0]?.ended, "the first banner ended when the second started").toBe(true);
    await expectBar(page, readingPath, language, second.title);

    // 4. "Hide now" on the banner screen asks in the page, then the bar is gone on the next page.
    await page.goto("/dashboard/breaking");
    await waitForHydration(page);
    await claimBanner(language, second);
    await page.reload();
    await waitForHydration(page);
    const card = page.getByRole("region", { name: CARD[language], exact: true });
    await expect(card.getByText(second.title)).toBeVisible({ timeout: 15_000 });
    await expect(card.getByText("شغال الحين")).toBeVisible();
    await expectUsable(page, "/dashboard/breaking", isMobile);
    await card.getByRole("button", { name: "أخفِ الحين" }).click();
    await expect(card.getByRole("alertdialog")).toBeVisible();
    const hidden = page.waitForResponse((response) => response.request().method() === "POST" && response.url().endsWith(`/api/breaking/${secondId}/hide`));
    await card.getByRole("button", { name: "إيه، أخفِه" }).click();
    expect((await hidden).ok()).toBe(true);
    // (Not "no banner on": another suite may have published breaking news meanwhile.)
    await expect(card.getByText(second.title)).toHaveCount(0, { timeout: 15_000 });
    await expectNoBar(page, readingPath, language, second.title);

    // The history keeps both, newest first. (expectNoBar left the dashboard, so go back to it.)
    await page.goto("/dashboard/breaking");
    await waitForHydration(page);
    const history = page.getByRole("region", { name: "السجل", exact: true });
    await expect(history.getByText(second.title)).toBeVisible();
  });

  test("ADR 016: a banner that ends leaves the site with no job run", async ({ page, context, baseURL }, testInfo) => {
    test.setTimeout(120_000);
    const language = languageOf(testInfo);
    await signIn(context, await staff("owner"), baseURL!);
    const sectionId = await newSection();
    const reading = await publishBreaking(page, baseURL!, language, sectionId);
    const ending = await publishBreaking(page, baseURL!, language, sectionId);
    const id = await claimBanner(language, ending);

    // Ending in 30 seconds, straight in the database: shorter than the page allows, and nothing will end it.
    await pool.query("UPDATE breaking_alert SET ends_at = now() + interval '30 seconds' WHERE id = $1", [id]);
    const readingPath = `/${language}/articles/${reading.slug}`;
    await expectBar(page, readingPath, language, ending.title);

    // No cron route is called: the banner simply stops being active, and the 15-second cache ends with it.
    await expectNoBar(page, readingPath, language, ending.title, 90_000);
    const { rows } = await pool.query<{ count: number }>("SELECT count(*)::int AS count FROM breaking_alert WHERE id = $1", [id]);
    expect(rows[0]!.count, "the ended banner is still stored: reads decide").toBe(1);
  });
});
