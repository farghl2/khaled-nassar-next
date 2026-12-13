import crypto from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { Pool } from "pg";
import { waitForHydration } from "./support/hydration";

/**
 * Spec 03 · Articles, end to end (F-J02, F-J03, F-J04, F-J06, F-J07, F-J22, F-R01), on a desktop browser
 * and a 390px phone. Staff sessions and a ready image are seeded in the database, as in the media E2E.
 */
const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest("hex");
const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5442/khaled_nassar?schema=public";
// One pool per worker file run: a worker can run this file again (another project) after afterAll closed it.
let openPool: Pool | null = null;
const pool = { query: ((...args: Parameters<Pool["query"]>) => (openPool ??= new Pool({ connectionString: DATABASE_URL })).query(...args)) as Pool["query"] };

async function staff(role: "owner" | "writer", language: "ar" | "en" = "ar"): Promise<{ id: string; token: string }> {
  const roleId = (await pool.query<{ id: string }>("SELECT id FROM role WHERE key = $1", [role])).rows[0]!.id;
  const id = crypto.randomUUID();
  const token = `e2e-articles-${id}`;
  const now = new Date();
  await pool.query(
    `INSERT INTO app_user (id, name, email, password_hash, role_id, status, must_change_password, two_factor_enabled, dashboard_language, created_at, updated_at)
     VALUES ($1, $2, $3, 'e2e', $4, 'active', false, true, $5, $6, $6)`,
    [id, `E2E ${role} ${id.slice(0, 6)}`, `e2e-${id}@example.com`, roleId, language, now],
  );
  await pool.query(
    `INSERT INTO user_session (id, user_id, token_hash, level, device, country, created_at, updated_at, expires_at, last_seen_at)
     VALUES ($1, $2, $3, 'full', 'Playwright', 'KW', $4, $4, $5, $4)`,
    [crypto.randomUUID(), id, sha256(token), now, new Date(now.getTime() + 86_400_000)],
  );
  return { id, token };
}

async function signIn(context: BrowserContext, token: string, baseURL: string) {
  await context.addCookies([{ name: "kn_session", value: token, url: baseURL }]);
}

async function readyImage(ownerId: string): Promise<string> {
  const id = crypto.randomUUID();
  await pool.query(
    `INSERT INTO media (id, kind, bucket, status, original_key, original_file_name, mime_type, bytes, width, height, alt_ar, alt_en, credit, uploaded_by, created_at, updated_at)
     VALUES ($1, 'image', 'public', 'ready', $2, 'e2e.jpg', 'image/jpeg', 2048, 1600, 900, 'صورة', 'Photo', 'KUNA', $3, now(), now())`,
    [id, `originals/${id}/e2e.jpg`, ownerId],
  );
  return id;
}

/** A section of its own for each test: CI starts with an empty database, and the taxonomy E2E deletes sections. */
async function firstSection(): Promise<string> {
  const id = crypto.randomUUID();
  const suffix = id.slice(0, 8);
  await pool.query(
    `INSERT INTO section (id, slug, name_ar, name_en, name_ar_key, name_en_key, menu_position, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, (SELECT COALESCE(MAX(menu_position), 0) + 1 FROM section), now(), now())`,
    [id, `e2e-articles-${suffix}`, `قسم ${suffix}`, `Section ${suffix}`, `قسم ${suffix}`, `section ${suffix}`],
  );
  return id;
}

/** Answers the checklist safely: "Yes" (أيوه) to the two-sources question, "No" (لا) to the rest. The dashboard is Arabic on this branch. */
async function answerChecklist(page: Page) {
  const dialog = page.getByRole("dialog");
  const questions = dialog.locator("fieldset").filter({ has: page.getByRole("button", { name: "لا", exact: true }) });
  await questions.first().waitFor();
  for (const fieldset of await questions.all()) {
    const safe = /مصدرين/.test(await fieldset.locator("legend").innerText()) ? "أيوه" : "لا";
    await fieldset.getByRole("button", { name: safe, exact: true }).click();
  }
}

async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).exclude("[data-sonner-toast]").analyze();
  expect(results.violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test.afterAll(async () => {
  await openPool?.end();
  openPool = null;
});

test("F-J02 → F-R01 → F-J06: write, publish with the checklist, correct, re-slug and unpublish", async ({ page, context, baseURL }) => {
  test.setTimeout(240_000);
  const owner = await staff("owner");
  await signIn(context, owner.token, baseURL!);
  const slug = `e2e-${crypto.randomUUID().slice(0, 8)}`;

  await page.goto("/dashboard/articles/new");
  await page.getByRole("button", { name: "ابدأ الكتابة" }).click();
  await page.waitForURL(/\/dashboard\/articles\/[0-9a-f-]+\/ar$/);
  const articleId = page.url().split("/").at(-2)!;
  await expectAccessible(page);

  // Shared settings and the slug through the API, so the test doesn't depend on media thumbnails (MinIO).
  const api = page.context().request;
  const headers = { Origin: baseURL!, "content-type": "application/json" };
  expect((await api.patch(`/api/articles/${articleId}`, { headers, data: { type: "news", sectionId: await firstSection(), featuredImageId: await readyImage(owner.id) } })).ok()).toBe(true);
  expect((await api.put(`/api/articles/${articleId}/slug`, { headers, data: { slug } })).ok()).toBe(true);
  await page.reload();
  await page.locator("#title").fill("مجلس الأمة يقر قانون الإعلام الجديد بأغلبية واضحة");
  await page.locator("#whatHappened\\.0").fill("القانون يتطلب ترخيصاً للمنصات الإخبارية");
  await page.locator("#whatHappened\\.1").fill("يبدأ التطبيق في أبريل 2027");
  await expect(page.getByRole("status").filter({ hasText: /محفوظ قبل/ })).toBeVisible({ timeout: 15_000 });

  await page.getByRole("button", { name: "نشر", exact: true }).click();
  await answerChecklist(page);
  await page.getByRole("dialog").getByRole("button", { name: "نشر", exact: true }).click();
  await page.waitForURL(/\/distribute$/);
  await expect(page.getByText("نص قناة الواتساب")).toBeVisible();
  await expect(page.getByText(`utm_campaign=${slug}`)).toBeVisible();

  const live = await page.request.get(`/ar/articles/${slug}`);
  expect(live.status()).toBe(200);
  const html = await live.text();
  expect(html).toContain("شنو صار؟");
  expect(html).toContain('"@type":"NewsArticle"');

  // F-J06: a correction is shown on the article.
  await page.goto(`/dashboard/articles/${articleId}/ar`);
  await page.locator("#title").fill("مجلس الأمة يقر قانون الإعلام الجديد بأغلبية 42 صوتاً");
  await expect(page.getByRole("button", { name: "انشر التعديلات" })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "انشر التعديلات" }).click();
  await page.getByRole("radio", { name: /^تصحيح/ }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("The vote count was missing from the headline");
  await answerChecklist(page);
  await page.getByRole("dialog").getByRole("button", { name: "انشر التعديلات" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect.poll(async () => (await page.request.get(`/ar/articles/${slug}`)).text()).toContain("The vote count was missing from the headline");

  // Re-slug: the old URL redirects (301) and the old slug is reserved.
  const renamed = await api.put(`/api/articles/${articleId}/slug`, { headers, data: { slug: `${slug}-new`, confirmRedirect: true } });
  expect(renamed.ok()).toBe(true);
  // The proxy remembers a path's answer for up to 60 seconds per server instance (spec 03 §2.5).
  await expect.poll(async () => (await page.request.get(`/ar/articles/${slug}`, { maxRedirects: 0 })).status(), { timeout: 90_000, intervals: [5_000] }).toBe(301);
  const old = await page.request.get(`/ar/articles/${slug}`, { maxRedirects: 0 });
  expect(old.headers().location).toContain(`/ar/articles/${slug}-new`);

  // Unpublish: the URL answers 410 "no longer available" (after the proxy's one-minute memory).
  expect((await api.post(`/api/articles/${articleId}/translations/ar/unpublish`, { headers, data: {} })).ok()).toBe(true);
  await expect.poll(async () => (await page.request.get(`/ar/articles/${slug}-new`)).status(), { timeout: 90_000, intervals: [5_000] }).toBe(410);
});

test("F-J22: a writer submits for review, the owner rejects with a reason, the list shows it waiting", async ({ browser, baseURL }) => {
  const writer = await staff("writer");
  const owner = await staff("owner");
  const writerContext = await browser.newContext();
  await signIn(writerContext, writer.token, baseURL!);
  const page = await writerContext.newPage();
  const headers = { Origin: baseURL!, "content-type": "application/json" };
  const created = await (await writerContext.request.post("/api/articles", { headers, data: { language: "ar", type: "news", sectionId: await firstSection() } })).json();
  const id = created.data.id as string;
  await writerContext.request.patch(`/api/articles/${id}`, { headers, data: { featuredImageId: await readyImage(owner.id) } });
  await writerContext.request.put(`/api/articles/${id}/slug`, { headers, data: { slug: `review-${id.slice(-8)}` } });
  await writerContext.request.patch(`/api/articles/${id}/translations/ar`, { headers, data: { baseVersion: 0, lockToken: "e2e-writer-tab", title: "عنوان للمراجعة", whatHappened: ["واحد", "اثنين"] } });
  await writerContext.request.delete(`/api/articles/${id}/translations/ar/lock`, { headers, data: { lockToken: "e2e-writer-tab" } });

  await page.goto(`/dashboard/articles/${id}/ar`);
  await expect(page.getByRole("button", { name: "نشر", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "أرسل للمراجعة" }).click();
  await expect(page.getByText("ينتظر المراجعة.")).toBeVisible();

  const ownerContext = await browser.newContext();
  await signIn(ownerContext, owner.token, baseURL!);
  const ownerPage = await ownerContext.newPage();
  await ownerPage.goto("/dashboard/articles");
  await expect(ownerPage.getByText(/ينتظر المراجعة/).first()).toBeVisible();
  await ownerPage.goto(`/dashboard/articles/${id}/ar`);
  await expect(ownerPage.getByText("ينتظر المراجعة.")).toBeVisible();
  await ownerPage.getByRole("button", { name: "ارفضه" }).click();
  await ownerPage.getByRole("dialog").getByRole("textbox").fill("Add a second source, please");
  await ownerPage.getByRole("dialog").getByRole("button", { name: "ارفضه" }).click();
  await expect(ownerPage.getByText("Add a second source, please")).toBeVisible();
  await writerContext.close();
  await ownerContext.close();
});

test("F-J04: quick publish waits without a signal and is sent once when it returns", async ({ page, context, baseURL }) => {
  const owner = await staff("owner");
  await signIn(context, owner.token, baseURL!);
  await firstSection(); // quick publish needs at least one section
  await page.goto("/dashboard/articles/quick");
  await waitForHydration(page);
  await page.getByRole("textbox").first().fill("إغلاق جزئي لطريق الدائري السادس");
  const slug = `quick-${crypto.randomUUID().slice(0, 8)}`;
  await page.getByPlaceholder("ring-road-closure").fill(slug);
  await context.setOffline(true);
  await page.getByRole("button", { name: "انشر عاجل" }).click();
  await answerChecklist(page);
  await page.getByRole("dialog").getByRole("button", { name: "نشر", exact: true }).click();
  await expect(page.getByText(/قاعد ينتظر النت/)).toBeVisible();
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByText("العاجل منشور")).toBeVisible({ timeout: 30_000 });
  const count = await pool.query("SELECT count(*)::int AS n FROM article WHERE slug = $1", [slug]);
  expect(count.rows[0].n).toBe(1);
  // Publishing breaking news turned the site's breaking bar on (spec 06); take it off so it covers no other suite's page.
  await pool.query("DELETE FROM breaking_alert WHERE article_id IN (SELECT id FROM article WHERE slug = $1)", [slug]);
});
