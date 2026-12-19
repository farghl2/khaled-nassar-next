import { expect, test } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { pool, signIn, staff } from "./support/staff";

/**
 * Spec 10 phase 1 · F-J27 (add a work and show it), F-J28 (a review needs permission before it shows) and
 * F-R16 (a reader requests proofreading; staff handle it in the inbox). The sample upload needs real storage,
 * so the request here goes without one; the sample rules are covered by the use case tests. Rows made here
 * are removed at the end.
 */
const BOOK = "E2E كتاب التجربة";
const REVIEWER = "E2E صاحب الرأي";
const READER = "E2E قارئ التدقيق";

async function cleanUp() {
  await pool.query("DELETE FROM review WHERE reviewer_name_ar LIKE 'E2E%'");
  await pool.query("DELETE FROM work WHERE title_ar LIKE 'E2E%'");
  await pool.query("DELETE FROM proofreading_request WHERE name LIKE 'E2E%'");
  await pool.query("DELETE FROM rate_limit_hit WHERE key LIKE 'form:proofreading:%'");
}

test.describe("works and reviews", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(({ isMobile }) => isMobile, "Shares rows and the form's rate limit: desktop only");
  test.beforeAll(cleanUp);
  test.afterAll(cleanUp);

  test("F-J27: the journalist adds a work and it shows on the works page", async ({ page, context, baseURL }) => {
    await signIn(context, await staff(["worksEdit"]), baseURL!);
    await page.goto("/dashboard/works/new");
    await waitForHydration(page);
    await page.getByRole("button", { name: "احفظ" }).click();
    // The book's language is Arabic: its Arabic title and author are required.
    await expect(page.getByText("هالحقل مطلوب.").first()).toBeVisible();

    await page.getByLabel("العنوان · عربي").fill(BOOK);
    await page.getByLabel("المؤلف · عربي").fill("E2E مؤلف");
    await page.getByRole("button", { name: "احفظ" }).click();
    await expect(page).toHaveURL(/\/dashboard\/works$/);
    await expect(page.getByRole("link").filter({ hasText: BOOK })).toBeVisible();

    await page.goto("/ar/works");
    await expect(page.getByRole("heading", { level: 1, name: "أعمال دقّقتها" })).toBeVisible();
    await expect(page.getByText(BOOK).first()).toBeVisible();
  });

  test("F-J28: a review without permission can't be shown; with it, the journalist shows it", async ({ page, context, baseURL }) => {
    await signIn(context, await staff(["reviewsEdit", "reviewsShow"]), baseURL!);
    await page.goto("/dashboard/works/reviews/new");
    await waitForHydration(page);
    await page.getByLabel("صاحب الرأي · عربي").fill(REVIEWER);
    await page.getByLabel("النص · عربي").fill("كلام جميل عن شغل التدقيق في الكتاب.");
    await page.getByRole("button", { name: "احفظ" }).click();
    await expect(page).toHaveURL(/\/dashboard\/works\/reviews$/);
    const row = page.getByRole("listitem").filter({ hasText: REVIEWER });
    await expect(row.getByText("بدون موافقة")).toBeVisible();
    await expect(row.getByRole("switch")).toBeDisabled();

    await row.getByRole("link").click();
    await waitForHydration(page);
    await page.getByRole("checkbox", { name: "عندي موافقة صاحب الرأي على نشر اسمه وكلامه." }).click();
    await page.getByRole("button", { name: "احفظ" }).click();
    await expect(page).toHaveURL(/\/dashboard\/works\/reviews$/);
    const shown = page.getByRole("listitem").filter({ hasText: REVIEWER });
    await shown.getByRole("switch").click();
    await expect(shown.getByRole("switch")).toBeChecked();
    await expect.poll(async () => (await pool.query<{ is_visible: boolean }>("SELECT is_visible FROM review WHERE reviewer_name_ar = $1", [REVIEWER])).rows[0]?.is_visible).toBe(true);
  });

  test("F-R16: a reader requests proofreading; staff find it in the inbox", async ({ page, context, baseURL }) => {
    await page.goto("/ar/works/request");
    await waitForHydration(page);
    await page.getByLabel("الاسم", { exact: true }).fill(READER);
    await page.getByLabel("طريقة التواصل").fill("reader@example.com");
    await page.getByLabel("عنوان الكتاب").fill("E2E رواية للتدقيق");
    // A file that isn't PDF or Word is cleared at once, with a message naming it; nothing is uploaded.
    const sample = page.locator("#request-sample");
    await sample.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
    await expect(page.getByRole("alert").filter({ hasText: "«notes.txt» مو ملف PDF ولا Word" })).toBeVisible();
    await expect(page.locator("#request-sample")).toHaveJSProperty("value", "");
    // A ticket younger than 3 seconds is treated as a bot (§3.6).
    await page.waitForTimeout(3_200);
    await page.getByRole("button", { name: "أرسل الطلب" }).click();
    await expect(page.getByRole("status").filter({ hasText: "وصل طلبك" })).toBeVisible();

    await signIn(context, await staff(["requests"]), baseURL!);
    await page.goto("/dashboard/inbox");
    await expect(page).toHaveURL(/\/dashboard\/inbox\/requests/);
    const row = page.getByRole("link").filter({ hasText: READER });
    await expect(row).toBeVisible();
    await row.click();
    await waitForHydration(page);
    await expect(page.getByText("ما أرفق عينة.")).toBeVisible();
    await page.getByRole("button", { name: "أرشف" }).click();
    await expect(page.getByRole("button", { name: "رجّعها" })).toBeVisible();
  });
});
