import crypto from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { pool, signIn, staff } from "./support/staff";

/**
 * The image picker uploads first: drop an image, add its credit, upload, and it becomes the article's
 * main image once ready. The presigned upload is mocked as in the media E2E; "complete" answers with a
 * real ready media row, so the editor saves an image the API accepts.
 */
async function expectAccessible(page: Page) {
  // The new image fades in (motion writes opacity inline): axe must read the final colours, not a frame mid-fade.
  // 0 is also the fade's first frame, so wait until every faded element is fully shown or hidden, and nothing
  // changed since the previous poll (200 ms apart).
  await page.waitForFunction(
    () => {
      const faded = [...document.querySelectorAll<HTMLElement>("[style*='opacity']")];
      const snapshot = faded.map((element) => element.style.opacity).join("|");
      const state = window as unknown as { __opacitySnapshot?: string };
      const steady = state.__opacitySnapshot === snapshot;
      state.__opacitySnapshot = snapshot;
      const settled = faded.every((element) => Number(element.style.opacity) === 1 || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
      return steady && settled;
    },
    undefined,
    { polling: 200 },
  );
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).exclude("[data-sonner-toast]").analyze();
  expect(results.violations).toEqual([]);
}

async function section(): Promise<string> {
  const id = crypto.randomUUID();
  const suffix = id.slice(0, 8);
  await pool.query(
    `INSERT INTO section (id, slug, name_ar, name_en, name_ar_key, name_en_key, menu_position, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, (SELECT COALESCE(MAX(menu_position), 0) + 1 FROM section), now(), now())`,
    [id, `e2e-picker-${suffix}`, `قسم ${suffix}`, `Section ${suffix}`, `قسم ${suffix}`, `section ${suffix}`],
  );
  return id;
}

async function readyImage(): Promise<string> {
  const id = crypto.randomUUID();
  const owner = (await pool.query<{ id: string }>("SELECT id FROM app_user ORDER BY created_at LIMIT 1")).rows[0]!.id;
  await pool.query(
    `INSERT INTO media (id, kind, bucket, status, original_key, original_file_name, mime_type, bytes, width, height, alt_ar, credit, uploaded_by, created_at, updated_at)
     VALUES ($1, 'image', 'public', 'ready', $2, 'souq.jpg', 'image/jpeg', 4, 1600, 900, 'سوق المباركية', 'Zairon', $3, now(), now())`,
    [id, `originals/${id}/souq.jpg`, owner],
  );
  return id;
}

async function mockUpload(page: Page, mediaId: string): Promise<{ started: () => boolean }> {
  let started = false;
  await page.route("**/api/media/uploads", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    started = true;
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ data: { uploadId: mediaId, uploadUrl: `https://storage.test/public/originals/${mediaId}/souq.jpg`, headers: { "Content-Type": "image/jpeg" }, expiresAt: new Date(Date.now() + 900_000).toISOString() } }),
    });
  });
  await page.route("https://storage.test/**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.route("**/api/media/uploads/*/complete", (route) =>
    route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ data: { id: mediaId, kind: "image", bucket: "public", status: "processing", fileName: "souq.jpg", mimeType: "image/jpeg", bytes: 4, credit: "Zairon", urls: {}, usageCount: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } }),
    }),
  );
  return { started: () => started };
}

test("the image picker uploads first and the new image becomes the main image (Arabic)", async ({ page, context, baseURL, isMobile }) => {
  await signIn(context, await staff("owner"), baseURL!);
  const headers = { Origin: baseURL!, "content-type": "application/json" };
  const created = await (await context.request.post("/api/articles", { headers, data: { language: "ar", type: "news", sectionId: await section() } })).json();
  const articleId = created.data.id as string;
  const mediaId = await readyImage();
  const upload = await mockUpload(page, mediaId);

  await page.goto(`/dashboard/articles/${articleId}/ar`);
  await waitForHydration(page);
  if (isMobile) await page.getByRole("tab", { name: "الإعدادات" }).click();
  await page.getByRole("button", { name: "ارفع أو اختر صورة" }).click();

  const picker = page.getByRole("dialog");
  await expect(picker.getByRole("button", { name: "ارفع صورة جديدة" })).toHaveAttribute("aria-pressed", "true");
  await expect(picker.getByText("اسحب الصورة هني أو اضغط تختارها").first()).toBeVisible();
  await expectAccessible(page);

  await picker.locator('input[type="file"]').setInputFiles({ name: "souq.jpg", mimeType: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0]) });
  await expect(picker.getByRole("img", { name: "معاينة الصورة المختارة" })).toBeVisible();
  await expectAccessible(page);

  await picker.getByRole("button", { name: "ارفع واستخدم الصورة" }).click();
  await expect(picker.getByText("لازم تكتب المصدر للصور العامة.")).toBeVisible();
  expect(upload.started()).toBe(false);

  await picker.getByLabel("المصدر / الحقوق").fill("Zairon");
  await picker.getByLabel("النص البديل بالعربي (اختياري)").fill("سوق المباركية");
  await picker.getByRole("button", { name: "ارفع واستخدم الصورة" }).click();

  await expect(picker).toBeHidden({ timeout: 15_000 });
  expect(upload.started()).toBe(true);
  await expect(page.getByText("تم اختيار صورة")).toBeVisible();
  await expect
    .poll(async () => (await (await context.request.get(`/api/articles/${articleId}`)).json()).data.featuredImageId, { timeout: 15_000 })
    .toBe(mediaId);

  // The library is still one tap away.
  await page.getByRole("button", { name: "غيّر الصورة" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "من المكتبة" }).click();
  await expect(page.getByRole("dialog").getByRole("searchbox")).toBeVisible();
});
