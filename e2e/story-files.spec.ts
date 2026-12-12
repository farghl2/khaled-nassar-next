import crypto from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, request as playwrightRequest, test, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";
import { Pool } from "pg";
import { waitForHydration } from "./support/hydration";

/**
 * Spec 05 · Story files, end to end (F-J09, F-R06), on a desktop browser and a 390px phone.
 * Staff sessions and a ready image are seeded in the database, as in the articles E2E.
 * Steps that need a published article (key questions, linking an article in the editor, "Part of" on the
 * article page, `isPartOf`) are covered by the use case, route and integration tests of spec 05.
 */
const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest("hex");
const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5442/khaled_nassar?schema=public";
// One pool per worker file run: a worker can run this file again (another project) after afterAll closed it.
let openPool: Pool | null = null;
const pool = { query: ((...args: Parameters<Pool["query"]>) => (openPool ??= new Pool({ connectionString: DATABASE_URL })).query(...args)) as Pool["query"] };

async function owner(): Promise<{ id: string; token: string }> {
  const roleId = (await pool.query<{ id: string }>("SELECT id FROM role WHERE key = 'owner'")).rows[0]!.id;
  const id = crypto.randomUUID();
  const token = `e2e-files-${id}`;
  const now = new Date();
  await pool.query(
    `INSERT INTO app_user (id, name, email, password_hash, role_id, status, must_change_password, two_factor_enabled, dashboard_language, created_at, updated_at)
     VALUES ($1, $2, $3, 'e2e', $4, 'active', false, true, 'ar', $5, $5)`,
    [id, `E2E files ${id.slice(0, 6)}`, `e2e-files-${id}@example.com`, roleId, now],
  );
  await pool.query(
    `INSERT INTO user_session (id, user_id, token_hash, level, device, country, created_at, updated_at, expires_at, last_seen_at)
     VALUES ($1, $2, $3, 'full', 'Playwright', 'KW', $4, $4, $5, $4)`,
    [crypto.randomUUID(), id, sha256(token), now, new Date(now.getTime() + 86_400_000)],
  );
  return { id, token };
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

/**
 * A public file in Arabic only, with one key event on `day`, closed when asked. Made through the API, not
 * the database, so the site's cached pages are refreshed as they are after a journalist's change.
 */
async function publicFile(api: APIRequestContext, baseURL: string, input: { ownerId: string; slug: string; nameAr: string; whereAr: string; eventAr: string; day: string; close?: boolean }) {
  const headers = { origin: baseURL };
  const created = await api.post("/api/story-files", { headers, data: { nameAr: input.nameAr, whereAr: input.whereAr, slug: input.slug, imageId: await readyImage(input.ownerId) } });
  expect(created.status()).toBe(201);
  const id = ((await created.json()) as { data: { id: string } }).data.id;
  const event = await api.post(`/api/story-files/${id}/timeline`, { headers, data: { eventDate: input.day, textAr: input.eventAr, sourceAr: "كونا", isKey: true } });
  expect(event.status()).toBe(201);
  expect((await api.post(`/api/story-files/${id}/make-public`, { headers })).status()).toBe(200);
  if (input.close) expect((await api.post(`/api/story-files/${id}/close`, { headers })).status()).toBe(200);
  return id;
}

/** An API client signed in as staff, for setting up data the way the dashboard does. */
const staffApi = (baseURL: string, token: string) => playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { cookie: `kn_session=${token}` } });

async function signIn(context: BrowserContext, token: string, baseURL: string) {
  await context.addCookies([{ name: "kn_session", value: token, url: baseURL }]);
}

async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).exclude("[data-sonner-toast]").analyze();
  expect(results.violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

/** Public pages are cached by tag and refreshed after each change; reload until the change shows. */
async function expectOnSite(page: Page, path: string, text: string | RegExp) {
  await expect(async () => {
    await page.goto(path);
    await expect(page.getByText(text).first()).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
}

const word = (project: string) => `${project}${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;

test.describe("F-J09 · Manage a story file", () => {
  // A whole flow with several axe scans; the phone project is slower.
  test.setTimeout(120_000);

  test("create a draft, add an event, make it public, close and reopen it", async ({ page, context, baseURL }, info) => {
    const me = await owner();
    await signIn(context, me.token, baseURL!);
    const w = word(info.project.name);
    const slug = `e2e-file-${w}`;
    const nameAr = `ملف ${w}`;
    const whereAr = `وين وصلنا في ملف ${w}`;
    const eventAr = `حدث تجريبي ${w}`;

    await page.goto("/dashboard/files/new");
    await waitForHydration(page);
    await page.getByLabel("الاسم بالعربي").fill(nameAr);
    await page.getByLabel("وين وصلنا (عربي)").fill(whereAr);
    await page.getByLabel("الرابط بالإنجليزي (slug)").fill(slug);
    await expectAccessible(page);
    await page.getByRole("button", { name: "احفظ مسودة" }).click();

    await expect(page).toHaveURL(/\/dashboard\/files\/[0-9a-f-]{36}$/);
    const fileId = page.url().split("/").pop()!;
    await expect(page.getByRole("heading", { name: nameAr }).first()).toBeVisible();
    // The image picker is the media library's own E2E; here the image is attached in the database.
    await pool.query("UPDATE story_file SET image_id = $1 WHERE id = $2", [await readyImage(me.id), fileId]);

    await page.goto(`/dashboard/files/${fileId}/events/new`);
    await waitForHydration(page);
    await page.getByLabel("سطر واحد بالعربي").fill(eventAr);
    await page.getByLabel("اسم المصدر (عربي)").fill("كونا");
    await expectAccessible(page);
    await page.getByRole("button", { name: "أضف حدث" }).click();
    await expect(page.getByText("انضاف الحدث")).toBeVisible();

    await page.goto(`/dashboard/files/${fileId}`);
    await waitForHydration(page);
    await expect(page.getByText(eventAr)).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: "انشر الملف" }).click();
    await expect(page.getByRole("button", { name: "سكّر الملف" })).toBeVisible();

    await expectOnSite(page, `/ar/files/${slug}`, whereAr);
    await expect(page.getByRole("heading", { level: 1, name: nameAr })).toBeVisible();
    await expect(page.getByText(eventAr)).toBeVisible();
    await expectAccessible(page);
    await expectOnSite(page, "/ar/files", nameAr);
    // No English name or "Where things stand": the English URL goes to the English list.
    await page.goto(`/en/files/${slug}`);
    await expect(page).toHaveURL(/\/en\/files$/);

    await page.goto(`/dashboard/files/${fileId}`);
    await waitForHydration(page);
    await page.getByRole("button", { name: "سكّر الملف" }).click();
    await expect(page.getByRole("button", { name: "افتح الملف مرة ثانية" })).toBeVisible();
    await expectOnSite(page, `/ar/files/${slug}`, "الملف مغلق");

    await page.goto(`/dashboard/files/${fileId}`);
    await waitForHydration(page);
    await page.getByRole("button", { name: "افتح الملف مرة ثانية" }).click();
    await expect(page.getByRole("button", { name: "سكّر الملف" })).toBeVisible();
  });
});

test.describe("F-R06 · Story file pages", () => {
  test("lists active files first and closed ones below, and works without JavaScript", async ({ page, browser, request, baseURL }, info) => {
    const me = await owner();
    const api = await staffApi(baseURL!, me.token);
    const w = word(info.project.name);
    await publicFile(api, baseURL!, { ownerId: me.id, slug: `e2e-active-${w}`, nameAr: `نشط ${w}`, whereAr: `وين وصلنا ${w}`, eventAr: `حدث ${w}`, day: "2026-11-01" });
    await publicFile(api, baseURL!, { ownerId: me.id, slug: `e2e-closed-${w}`, nameAr: `مغلق ${w}`, whereAr: `خلص ${w}`, eventAr: `آخر حدث ${w}`, day: "2026-10-01", close: true });
    await api.dispose();

    // The /files list and a file page are complete HTML: readable with JavaScript off (ADR 015, spec 08 §2.22).
    const noScript = await browser.newContext({ baseURL, javaScriptEnabled: false });
    const plain = await noScript.newPage();
    await expect(async () => {
      await plain.goto("/ar/files");
      await expect(plain.getByRole("link", { name: new RegExp(`نشط ${w}`) })).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await expect(plain.getByRole("link", { name: new RegExp(`مغلق ${w}`) })).toBeVisible();
    await plain.goto("/ar/opinion");
    await expect(plain.getByRole("heading", { level: 1 })).toBeVisible();
    await plain.goto(`/ar/files/e2e-active-${w}`);
    await expect(plain.getByRole("heading", { level: 1, name: `نشط ${w}` })).toBeVisible();
    await expect(plain.getByText(`حدث ${w}`)).toBeVisible();
    await noScript.close();

    await page.goto("/ar/files");
    const active = page.getByRole("link", { name: new RegExp(`نشط ${w}`) });
    const closed = page.getByRole("link", { name: new RegExp(`مغلق ${w}`) });
    await expect(active).toBeVisible();
    await expect(closed).toBeVisible();
    // The list can re-render after hydration, so a read can land on a detached node: retry both reads together.
    await expect(async () => {
      const [activeBox, closedBox] = [await active.boundingBox(), await closed.boundingBox()];
      expect(activeBox && closedBox && closedBox.y > activeBox.y).toBe(true);
    }).toPass({ timeout: 10_000 });
    await expect(page.getByRole("heading", { name: "ملفات مغلقة" })).toBeVisible();
    await expectAccessible(page);

    await page.goto(`/ar/files/e2e-active-${w}`);
    await expect(page.getByRole("heading", { level: 1, name: `نشط ${w}` })).toBeVisible();
    await expect(page.getByText(`حدث ${w}`)).toBeVisible();
    await expectAccessible(page);
    // Arabic only: not on the English list.
    await page.goto("/en/files");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(`نشط ${w}`)).toHaveCount(0);
  });

  test("an old slug redirects permanently, the feed is RSS, and the sitemap lists the file", async ({ request, baseURL }, info) => {
    const me = await owner();
    const api = await staffApi(baseURL!, me.token);
    const w = word(info.project.name);
    const slug = `e2e-moved-${w}`;
    await publicFile(api, baseURL!, { ownerId: me.id, slug, nameAr: `منقول ${w}`, whereAr: `وين وصلنا ${w}`, eventAr: `حدث ${w}`, day: "2026-11-02" });
    await api.dispose();
    await pool.query(`INSERT INTO redirect (id, from_path, to_path, is_automatic, created_at, updated_at) VALUES ($1, $2, $3, true, now(), now())`, [
      crypto.randomUUID(),
      `/ar/files/e2e-old-${w}`,
      `/ar/files/${slug}`,
    ]);

    const moved = await request.get(`/ar/files/e2e-old-${w}`, { maxRedirects: 0 });
    expect(moved.status()).toBe(301);
    expect(moved.headers()["location"]).toContain(`/ar/files/${slug}`);

    const feed = await request.get(`/ar/files/${slug}/feed.xml`);
    expect(feed.status()).toBe(200);
    expect(feed.headers()["content-type"]).toContain("xml");
    expect(await feed.text()).toContain("<rss");

    await expect(async () => {
      const sitemap = await request.get("/ar/sitemap.xml");
      expect(await sitemap.text()).toContain(`/ar/files/${slug}`);
    }).toPass({ timeout: 30_000 });
  });
});
