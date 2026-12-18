import crypto from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { pool, signIn, staff } from "./support/staff";

/**
 * Spec 11 · tracking (T-DATA-01, F-S01, F-S08): a reader's article view is counted once by the platform
 * counter, a staff browser is not, and AI crawlers are counted, with a refused bot answered 403.
 * CCBot is used for the refusal: it is refused by default and no other suite switches it on.
 */

async function newSection(): Promise<string> {
  const id = crypto.randomUUID();
  const suffix = id.slice(0, 8);
  await pool.query(
    `INSERT INTO section (id, slug, name_ar, name_en, name_ar_key, name_en_key, menu_position, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, (SELECT COALESCE(MAX(menu_position), 0) + 1 FROM section), now(), now())`,
    [id, `e2e-views-${suffix}`, `قسم ${suffix}`, `Section ${suffix}`, `قسم ${suffix}`, `section ${suffix}`],
  );
  return id;
}

/** Publishes an English article through quick publish and takes its breaking bar off at once. */
async function publishArticle(page: Page, baseURL: string): Promise<{ id: string; slug: string }> {
  const questions = (await (await page.request.get("/api/articles/checklist-questions")).json()) as {
    data: { id: string; riskyAnswer: "yes" | "no" | null; inBreakingChecklist: boolean; isActive: boolean }[];
  };
  const checklist = questions.data.filter((q) => q.isActive && q.inBreakingChecklist).map((q) => ({ questionId: q.id, answer: q.riskyAnswer === "no" }));
  const tag = crypto.randomUUID().slice(0, 8);
  const slug = `e2e-views-${tag}`;
  const response = await page.request.post("/api/articles/quick", {
    headers: { Origin: baseURL },
    data: { clientId: crypto.randomUUID(), language: "en", headline: `View counter test ${tag}`, sectionId: await newSection(), slug, checklist },
  });
  expect(response.ok(), await response.text()).toBe(true);
  const { data } = (await response.json()) as { data: { id: string } };
  await pool.query("DELETE FROM breaking_alert WHERE article_id = $1", [data.id]);
  return { id: data.id, slug };
}

const viewsOf = async (articleId: string) =>
  Number((await pool.query<{ views: string | null }>("SELECT SUM(views) AS views FROM article_view_daily WHERE article_id = $1", [articleId])).rows[0]?.views ?? 0);

test.describe("analytics tracking", () => {
  test.skip(({ isMobile }) => isMobile, "Counts rows in the shared database: desktop only");

  test("T-DATA-01: a reader's view counts once per tab; a staff browser's doesn't", async ({ page, context, browser, baseURL }) => {
    await signIn(context, await staff("owner"), baseURL!);
    const article = await publishArticle(page, baseURL!);

    // Staff: signed in, so the session cookie goes with the beacon and the view isn't counted.
    const staffBeacon = page.waitForResponse((response) => response.url().endsWith("/api/public/views"));
    await page.goto(`/en/articles/${article.slug}`);
    expect((await staffBeacon).status()).toBe(204);
    expect(await viewsOf(article.id)).toBe(0);

    const reader = await browser.newContext();
    const readerPage = await reader.newPage();
    const beacon = readerPage.waitForResponse((response) => response.url().endsWith("/api/public/views"));
    await readerPage.goto(`/en/articles/${article.slug}`);
    expect((await beacon).status()).toBe(204);
    await expect.poll(() => viewsOf(article.id)).toBe(1);
    // A reload in the same tab within 30 minutes is not a new view: no beacon at all.
    let sentAgain = false;
    readerPage.on("request", (request) => {
      if (request.url().endsWith("/api/public/views")) sentAgain = true;
    });
    // The article page keeps a connection open (no "networkidle"): wait for the page, then a moment for its effects.
    await readerPage.reload({ waitUntil: "load" });
    await expect(readerPage.locator("h1")).toBeVisible();
    await readerPage.waitForTimeout(1_500);
    expect(sentAgain).toBe(false);
    await reader.close();
  });

  test("F-S08: AI crawlers are counted, and a bot the policy refuses gets 403", async ({ request }) => {
    const path = `/en?e2e=${crypto.randomUUID().slice(0, 8)}`;
    const refused = await request.get(path, { headers: { "user-agent": "CCBot/2.0 (https://commoncrawl.org/faq/)" } });
    expect(refused.status()).toBe(403);
    const allowed = await request.get(path, { headers: { "user-agent": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)" } });
    expect(allowed.status()).toBe(200);
    const counted = async (bot: string, refusedVisit: boolean) =>
      Number((await pool.query<{ visits: number }>("SELECT COALESCE(SUM(visits), 0)::int AS visits FROM crawler_visit_daily WHERE bot = $1 AND path = '/en' AND refused = $2", [bot, refusedVisit])).rows[0]?.visits ?? 0);
    await expect.poll(() => counted("CCBot", true)).toBeGreaterThan(0);
    await expect.poll(() => counted("OAI-SearchBot", false)).toBeGreaterThan(0);
  });
});
