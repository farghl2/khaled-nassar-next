import { generateKeyPairSync } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { NO_ACCESS, pool, signIn, staff } from "./support/staff";

/**
 * Spec 11 · the analytics screens (A-STATS-01, 10, 12, CSV, §8). Google is the local stand-in
 * (e2e/support/google-mock-server.mjs), which answers every report with three made-up rows. The Google
 * connection is one shared row, so the connected tests run on desktop only and reset it at the end.
 */

const GOOGLE_MOCK = "http://127.0.0.1:4599";
const IDS = { measurementId: "G-E2ETEST01", propertyId: "412345678", searchConsoleSite: "sc-domain:example.com" };

async function resetGoogle(request: APIRequestContext) {
  await pool.query("DELETE FROM site_secret WHERE key = 'google_service_account'");
  await pool.query("DELETE FROM site_status WHERE key IN ('google_connection', 'google_last_sync')");
  await pool.query("DELETE FROM setting_change WHERE setting_key = 'integrations'");
  await pool.query("DELETE FROM site_setting WHERE key = 'integrations'");
  await pool.query("DELETE FROM report_cache");
  await request.post(`${GOOGLE_MOCK}/__control`, { data: {} });
}

/** Connects the stand-in through the API, as the settings screen would. */
async function connectGoogle(page: Page, baseURL: string) {
  const current = await (await page.request.get("/api/settings/integrations")).json();
  expect((await page.request.put("/api/settings/integrations", { headers: { Origin: baseURL }, data: { value: IDS, version: current.data.version } })).ok()).toBe(true);
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
  const key = JSON.stringify({ type: "service_account", project_id: "e2e-project", private_key_id: "e2e", private_key: privateKey, client_email: "e2e-site@e2e-project.iam.gserviceaccount.com" });
  expect((await page.request.put("/api/settings/integrations/google/key", { headers: { Origin: baseURL }, data: { key } })).ok()).toBe(true);
}

async function expectAccessible(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).exclude("[data-sonner-toast]").analyze();
  expect(results.violations, where).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `horizontal scroll on ${where}`).toBeLessThanOrEqual(0);
}

test.describe("analytics screens", () => {
  test.describe.configure({ mode: "serial" });
  test.afterAll(async ({ request }) => {
    await resetGoogle(request);
    await pool.query("DELETE FROM follower_count");
  });

  test("not connected: the site's own numbers, the notice, every tab reachable, axe-clean (desktop and 390px)", async ({ page, context, baseURL, request }) => {
    await resetGoogle(request);
    await signIn(context, await staff("owner"), baseURL!);
    await page.goto("/dashboard/analytics");
    await waitForHydration(page);
    await expect(page.getByText("Google Analytics مو مربوط")).toBeVisible();
    await expect(page.getByText("مشاهدات عداد الموقع")).toBeVisible();
    await expectAccessible(page, "overview");
    for (const [tab, path] of [["المحتوى", "content"], ["الحين", "realtime"], ["الذكاء الاصطناعي", "ai"], ["المتابعين", "followers"]] as const) {
      await page.getByRole("navigation", { name: "تقارير التحليلات" }).getByRole("link", { name: tab, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/dashboard/analytics/${path}`));
      await waitForHydration(page);
      await expectAccessible(page, path);
    }
  });

  test("access: analytics alone sees the reports without CSV; no analytics, no reports", async ({ page, context, baseURL }) => {
    await signIn(context, await staff(["analytics"]), baseURL!);
    await page.goto("/dashboard/analytics/traffic");
    await waitForHydration(page);
    await expect(page.getByRole("link", { name: "نزّل الأرقام CSV" })).toHaveCount(0);
    expect((await page.request.get("/api/analytics/export/traffic?range=7d")).status()).toBe(403);

    await context.clearCookies();
    await signIn(context, await staff(["draft"]), baseURL!);
    await page.goto("/dashboard/analytics");
    await expect(page.getByText(NO_ACCESS)).toBeVisible();
  });

  test("connected: KPIs, the table view kept in the URL, real time and a CSV download", async ({ page, context, baseURL, request, isMobile }) => {
    test.skip(isMobile, "Changes the shared Google connection: desktop only");
    await resetGoogle(request);
    await signIn(context, await staff("owner"), baseURL!);
    await connectGoogle(page, baseURL!);

    // The report itself says whether Google answered; on failure the message shows the sources it returned.
    const overview = page.waitForResponse((response) => response.url().includes("/api/analytics/overview"), { timeout: 60_000 });
    await page.goto("/dashboard/analytics?range=7d");
    const answer = await overview;
    expect(answer.status(), await answer.text()).toBe(200);
    const report = (await answer.json()) as { data: { sources: { kind: string; status: string }[] } };
    expect(report.data.sources.find((source) => source.kind === "ga4"), JSON.stringify(report.data.sources)).toMatchObject({ status: "ok" });
    await waitForHydration(page);
    await expect(page.getByText("Google Analytics مو مربوط")).toHaveCount(0);
    await expect(page.getByText(/آخر تحديث/).first()).toBeVisible({ timeout: 15_000 });

    await page.getByRole("button", { name: "اعرض الجدول" }).first().click();
    await expect(page).toHaveURL(/tables=users-over-time/);
    await expect(page.getByRole("table", { name: "القرّاء والمشاهدات" })).toBeVisible();

    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: "نزّل الأرقام CSV" }).first().click();
    expect((await download).suggestedFilename()).toMatch(/\.csv$/);
    const csv = await page.request.get("/api/analytics/export/content?range=7d");
    expect(csv.status()).toBe(200);
    expect(csv.headers()["content-type"]).toContain("text/csv");

    await page.goto("/dashboard/analytics/realtime");
    await expect(page.getByText("قرّاء الحين (آخر ٣٠ دقيقة)")).toBeVisible();
    await expectAccessible(page, "realtime connected");
  });

  test("A-STATS-12: record, correct and delete follower counts", async ({ page, context, baseURL, isMobile }) => {
    test.skip(isMobile, "Writes the shared follower table: desktop only");
    await pool.query("DELETE FROM follower_count");
    await signIn(context, await staff(["analytics", "followers"]), baseURL!);
    await page.goto("/dashboard/analytics/followers");
    await waitForHydration(page);
    await expect(page.getByText("صار له أسبوع ما تسجلت أعداد المتابعين.")).toBeVisible();

    await page.getByRole("link", { name: "سجّل أعداد اليوم" }).click();
    await waitForHydration(page);
    await page.getByLabel(/قناة واتساب العربية/).fill("١٥٠٠٠");
    await page.getByLabel(/^إكس/).fill("12x");
    await page.getByRole("button", { name: "احفظ" }).click();
    await expect(page.getByText("اكتب رقم صحيح بدون فواصل عشرية.")).toBeVisible();
    await page.getByLabel(/^إكس/).fill("");
    await page.getByRole("button", { name: "احفظ" }).click();
    await expect(page).toHaveURL(/\/dashboard\/analytics\/followers$/);
    await expect(page.getByText(/15[,٬]?000/).first()).toBeVisible();
    await expect(page.getByText("صار له أسبوع ما تسجلت أعداد المتابعين.")).toHaveCount(0);

    // Back on the list after a save: the table switch only works once the page is interactive.
    await waitForHydration(page);
    await page.getByRole("button", { name: "اعرض الجدول" }).click();
    await expect(page).toHaveURL(/tables=/);
    await page.getByRole("link", { name: "عدّل العدد" }).first().click();
    await waitForHydration(page);
    await page.getByLabel("المتابعين").fill("15500");
    await page.getByRole("button", { name: "احفظ" }).click();
    await expect(page).toHaveURL(/\/dashboard\/analytics\/followers(\?.*)?$/);
    await expect(page.getByText(/15[,٬]?500/).first()).toBeVisible();

    // Back on the list after a save: the table switch only works once the page is interactive.
    await waitForHydration(page);
    await page.getByRole("button", { name: "اعرض الجدول" }).click();
    await expect(page).toHaveURL(/tables=/);
    await page.getByRole("link", { name: "عدّل العدد" }).first().click();
    await waitForHydration(page);
    await page.getByRole("button", { name: "احذف هالعدد" }).click();
    await page.getByRole("button", { name: "إيه، احذف" }).click();
    await expect(page).toHaveURL(/\/dashboard\/analytics\/followers(\?.*)?$/);
    await expect(page.getByText("صار له أسبوع ما تسجلت أعداد المتابعين.")).toBeVisible();
    const actions = await pool.query<{ action: string }>("SELECT action FROM audit_log WHERE entity_type = 'follower_count' ORDER BY created_at DESC LIMIT 3");
    expect(actions.rows.map((row) => row.action).sort()).toEqual(["followers_deleted", "followers_recorded", "followers_updated"]);
  });
});
