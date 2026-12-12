import { generateKeyPairSync } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { pool, signIn, staff } from "./support/staff";

/**
 * Spec 08 · Google connection (F-J15, A-SET-02) and the GA tag on the public site (F-R02). Google is the
 * local stand-in (e2e/support/google-mock-server.mjs); the key is generated here and thrown away. The
 * connection is one shared row, so the suite runs on the desktop project only and resets it at the end.
 */

const GOOGLE_MOCK = "http://127.0.0.1:4599";
const IDS = { measurementId: "G-E2ETEST01", propertyId: "412345678", searchConsoleSite: "sc-domain:example.com" };

function keyFile(email = "e2e-site@e2e-project.iam.gserviceaccount.com") {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
  return { email, privateKey, text: JSON.stringify({ type: "service_account", project_id: "e2e-project", private_key_id: "e2e", private_key: privateKey, client_email: email }) };
}

async function resetGoogle(request: APIRequestContext) {
  await pool.query("DELETE FROM site_secret WHERE key = 'google_service_account'");
  await pool.query("DELETE FROM site_status WHERE key IN ('google_connection', 'google_last_sync')");
  await pool.query("DELETE FROM setting_change WHERE setting_key = 'integrations'");
  await pool.query("DELETE FROM site_setting WHERE key = 'integrations'");
  await request.post(`${GOOGLE_MOCK}/__control`, { data: {} });
}

/** Saves the ids through the API so the public frame's cache is refreshed as in real use. */
async function saveIds(page: Page, baseURL: string, value: typeof IDS) {
  const current = await (await page.request.get("/api/settings/integrations")).json();
  const response = await page.request.put("/api/settings/integrations", { headers: { Origin: baseURL }, data: { value, version: current.data.version } });
  expect(response.ok()).toBe(true);
}

const uploadKey = (page: Page, text: string) => page.locator("#google-key-file").setInputFiles({ name: "service-account.json", mimeType: "application/json", buffer: Buffer.from(text) });

test.describe("settings: Google connection", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(({ isMobile }) => isMobile, "Changes the shared connection: desktop only (the phone layout is scanned in site-settings.spec.ts)");
  test.afterAll(async ({ request }, testInfo) => {
    if (testInfo.project.name === "desktop") await resetGoogle(request);
  });

  test("F-J15: ids, key upload, copy email, test with a missing dimension and no access, then fixed", async ({ page, context, baseURL, request }) => {
    await resetGoogle(request);
    await signIn(context, await staff("owner"), baseURL!);
    await page.goto("/dashboard/settings/integrations");
    await waitForHydration(page);
    await expect(page.getByText("جوجل مو مربوط")).toBeVisible();

    // Steps 1 to 3: a wrong format is refused next to the field.
    await page.getByLabel(/معرّف القياس/).fill("UA-1234");
    await page.getByRole("button", { name: "احفظ" }).first().click();
    await expect(page.getByText("معرّف القياس شكله G-ABC123XYZ")).toBeVisible();
    await page.getByLabel(/معرّف القياس/).fill(IDS.measurementId);
    await page.getByLabel(/معرّف الموقع في GA4/).fill(IDS.propertyId);
    await page.getByLabel(/موقع Search Console/).fill(IDS.searchConsoleSite);
    await page.getByRole("button", { name: "احفظ" }).first().click();
    await expect(page.getByText("انحفظ · الموقع تحدّث")).toBeVisible();

    // Step 4: not a key, then a key.
    await uploadKey(page, '{"type":"authorized_user"}');
    await expect(page.getByRole("alert").filter({ hasText: "مو ملف مفتاح حساب خدمة" })).toBeVisible();
    const key = keyFile();
    await uploadKey(page, key.text);
    await expect(page.getByText(key.email)).toBeVisible();
    await expect(page.getByText("المفتاح محفوظ، باقي الاختبار")).toBeVisible();
    // The page never holds the private key.
    expect(await page.content()).not.toContain(key.privateKey.split("\n")[1]!);

    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByRole("button", { name: "انسخ" }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(key.email);

    // A missing custom dimension and no Search Console access.
    await request.post(`${GOOGLE_MOCK}/__control`, { data: { searchConsole: "no_access", dimensions: ["content_id", "content_type", "section", "story_file", "site_language", "publish_date"] } });
    await page.getByRole("button", { name: "اختبر الربط" }).click();
    await expect(page.getByText("أضف إيميل حساب الخدمة كمستخدم في Search Console.")).toBeVisible();
    await expect(page.getByText("has_translation")).toBeVisible();
    await expect(page.getByText("الربط فيه مشكلة")).toBeVisible();

    // Fixed in Google: connected.
    await request.post(`${GOOGLE_MOCK}/__control`, { data: {} });
    await page.getByRole("button", { name: "اختبر الربط" }).click();
    await expect(page.getByText("مربوط", { exact: true })).toBeVisible();
  });

  test("F-J15: a replacement that fails the test keeps the working key", async ({ page, context, baseURL, request }) => {
    await signIn(context, await staff("owner"), baseURL!);
    await page.goto("/dashboard/settings/integrations");
    await waitForHydration(page);
    const before = await page.locator("code").first().textContent();
    await request.post(`${GOOGLE_MOCK}/__control`, { data: { ga4: "no_access" } });
    await uploadKey(page, keyFile("other@e2e-project.iam.gserviceaccount.com").text);
    await expect(page.getByRole("alert").filter({ hasText: "فخلينا القديم شغّال" })).toBeVisible();
    await expect(page.locator("code").first()).toHaveText(before!);
    await request.post(`${GOOGLE_MOCK}/__control`, { data: {} });
  });

  test("F-J15: removing the key asks first, then the connection is gone", async ({ page, context, baseURL }) => {
    await signIn(context, await staff("owner"), baseURL!);
    await page.goto("/dashboard/settings/integrations");
    await waitForHydration(page);
    await page.getByRole("button", { name: "احذف المفتاح" }).click();
    await page.getByRole("button", { name: "احذفه" }).click();
    await expect(page.getByText("جوجل مو مربوط")).toBeVisible();
    expect((await pool.query("SELECT 1 FROM site_secret WHERE key = 'google_service_account'")).rowCount).toBe(0);
  });

  test("A-SET-02: without siteIntegrations the API refuses", async ({ browser, baseURL }) => {
    const context = await browser.newContext();
    await signIn(context, await staff(["siteSocial"]), baseURL!);
    expect((await context.request.get(`${baseURL}/api/settings/integrations/google`)).status()).toBe(403);
    await context.close();
  });
});

test.describe("public site: Google Analytics tag (F-R02)", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(({ isMobile }) => isMobile, "Sets the shared Measurement ID: desktop only");

  test.beforeAll(async ({ browser, baseURL, request }) => {
    await resetGoogle(request);
    const context = await browser.newContext();
    await signIn(context, await staff("owner"), baseURL!);
    const page = await context.newPage();
    await saveIds(page, baseURL!, IDS);
    await context.close();
  });
  test.afterAll(async ({ request }) => resetGoogle(request));

  /** A reader's page with the real tag replaced by an empty script: no request leaves the machine. */
  async function readerPage(page: Page, consent: "granted" | "denied" | null) {
    const requests: string[] = [];
    await page.route("https://www.googletagmanager.com/**", async (route) => {
      requests.push(route.request().url());
      await route.fulfill({ contentType: "text/javascript", body: "" });
    });
    await page.addInitScript((value) => {
      if (value === null) window.localStorage.removeItem("kn-consent");
      else window.localStorage.setItem("kn-consent", value);
    }, consent);
    return requests;
  }

  const consentCalls = (page: Page) =>
    page.evaluate(() =>
      ((window as unknown as { dataLayer?: IArguments[] }).dataLayer ?? []).map((entry) => Array.from(entry)).filter((entry) => entry[0] === "consent").map((entry) => [entry[1], entry[2]]),
    );

  test("F-R02: consent starts denied, the tag loads after the content, and Accept grants analytics only", async ({ page }) => {
    const requests = await readerPage(page, null);
    await page.goto("/ar");
    await expect.poll(() => requests.length).toBe(1);
    expect(requests[0]).toContain("id=G-E2ETEST01");
    const first = await consentCalls(page);
    expect(first[0]).toEqual(["default", expect.objectContaining({ analytics_storage: "denied", ad_storage: "denied" })]);

    await page.getByRole("region", { name: "موافقة التحليلات" }).getByRole("button", { name: "أوافق" }).click();
    await expect.poll(async () => (await consentCalls(page)).at(-1)).toEqual(["update", { analytics_storage: "granted" }]);
  });

  test("F-R02: a page view is sent on client navigation with the page's language", async ({ page }) => {
    await readerPage(page, "granted");
    await page.goto("/ar");
    await expect.poll(() => page.evaluate(() => typeof (window as unknown as { gtag?: unknown }).gtag)).toBe("function");
    const pageViews = () =>
      page.evaluate(() => ((window as unknown as { dataLayer?: IArguments[] }).dataLayer ?? []).map((entry) => Array.from(entry)).filter((entry) => entry[0] === "event" && entry[1] === "page_view").length);
    await expect.poll(pageViews).toBe(1);
    await page.getByRole("link", { name: "عن الصحفي" }).first().click();
    await expect.poll(pageViews).toBe(2);
  });

  test("§2.16: a staff device never loads the tag", async ({ page }) => {
    const requests = await readerPage(page, "granted");
    await page.addInitScript(() => window.localStorage.setItem("kn_staff", "1"));
    await page.goto("/ar");
    await page.waitForLoadState("load");
    await page.waitForTimeout(3_500);
    expect(requests).toEqual([]);
    expect(await page.evaluate(() => (window as unknown as { dataLayer?: unknown[] }).dataLayer)).toBeUndefined();
  });
});
