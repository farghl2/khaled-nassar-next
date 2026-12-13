import crypto from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function createPool(): Pool {
  const url = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5442/khaled_nassar?schema=public";
  return new Pool({ connectionString: url });
}

async function expectAccessibleAndNoOverflow(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).exclude("[data-sonner-toast]").analyze();
  expect(results.violations).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe("F-J11 · Media library, upload, details, and usage protection", () => {
  let pool: Pool;
  let suffix: string;
  let arOwnerUserId: string;
  let arOwnerToken: string;
  let editableMediaId: string;
  let usedMediaId: string;

  test.beforeAll(async () => {
    pool = createPool();
    const ownerRoleRes = await pool.query<{ id: string }>(`SELECT id FROM role WHERE key = 'owner' LIMIT 1`);
    const ownerRoleId = ownerRoleRes.rows[0]!.id;

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60_000);
    suffix = crypto.randomUUID().slice(0, 8);

    arOwnerUserId = crypto.randomUUID();
    arOwnerToken = `e2e-media-ar-${suffix}`;
    await pool.query(
      `INSERT INTO app_user (id, name, email, password_hash, role_id, status, must_change_password, two_factor_enabled, dashboard_language, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'active', false, true, 'ar', $6, $6)`,
      [arOwnerUserId, "E2E Media Owner AR", `e2e-media-ar-${suffix}@example.com`, "e2e-hash", ownerRoleId, now],
    );
    await pool.query(
      `INSERT INTO user_session (id, user_id, token_hash, level, device, country, created_at, updated_at, expires_at, last_seen_at)
       VALUES ($1, $2, $3, 'full', 'Playwright', 'KW', $4, $4, $5, $4)`,
      [crypto.randomUUID(), arOwnerUserId, sha256(arOwnerToken), now, expiresAt],
    );

    editableMediaId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO media (id, kind, bucket, status, original_key, original_file_name, mime_type, bytes, width, height, dominant_color, alt_ar, alt_en, credit, uploaded_by, created_at, updated_at)
       VALUES ($1, 'image', 'public', 'ready', $2, $3, 'image/jpeg', 2048, 1600, 900, '#0e6b5c', $4, $5, 'KUNA', $6, $7, $7)`,
      [
        editableMediaId,
        `originals/${editableMediaId}/kuwait-towers.jpg`,
        `kuwait-towers-${suffix}.jpg`,
        `أبراج الكويت ${suffix}`,
        `Kuwait Towers ${suffix}`,
        arOwnerUserId,
        now,
      ],
    );

    usedMediaId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO media (id, kind, bucket, status, original_key, original_file_name, mime_type, bytes, width, height, dominant_color, alt_ar, alt_en, credit, uploaded_by, created_at, updated_at)
       VALUES ($1, 'image', 'public', 'ready', $2, $3, 'image/jpeg', 4096, 1200, 800, '#9a6a22', $4, $5, 'Reuters', $6, $7, $7)`,
      [
        usedMediaId,
        `originals/${usedMediaId}/assembly.jpg`,
        `assembly-${suffix}.jpg`,
        `مجلس الأمة ${suffix}`,
        `National Assembly ${suffix}`,
        arOwnerUserId,
        now,
      ],
    );

    await pool.query(
      `INSERT INTO media_usage (media_id, owner_type, owner_id, role, created_at)
       VALUES ($1, 'article', $2, 'featured_image', $3)`,
      [usedMediaId, crypto.randomUUID(), now],
    );
  });

  test.afterAll(async () => {
    await pool.query(`DELETE FROM media_usage WHERE media_id = ANY($1)`, [[editableMediaId, usedMediaId]]);
    await pool.query(`DELETE FROM media WHERE id = ANY($1)`, [[editableMediaId, usedMediaId]]);
    await pool.query(`DELETE FROM user_session WHERE user_id = $1`, [arOwnerUserId]);
    await pool.query(`DELETE FROM app_user WHERE id = $1`, [arOwnerUserId]);
    await pool.end();
  });

  test("searches by alt text, edits caption, and blocks deletion for used media (Arabic)", async ({ page, context }) => {
    await context.addCookies([{ name: "kn_session", value: arOwnerToken, domain: "localhost", path: "/" }]);

    await page.goto("/dashboard/media");
    await expect(page.getByRole("heading", { name: "مكتبة الوسائط" })).toBeVisible();
    await expect(page.getByText(`kuwait-towers-${suffix}.jpg`)).toBeVisible();
    await expectAccessibleAndNoOverflow(page);

    await page.getByPlaceholder("ابحث باسم الملف أو النص البديل أو الوصف...").fill(`أبراج الكويت ${suffix}`);
    await expect(page.getByText(`kuwait-towers-${suffix}.jpg`)).toBeVisible();
    await expect(page.getByText(`assembly-${suffix}.jpg`)).toBeHidden();

    await page.goto(`/dashboard/media/${editableMediaId}`);
    await expect(page.getByRole("heading", { name: "تفاصيل الملف" })).toBeVisible();
    await expectAccessibleAndNoOverflow(page);

    const captionInput = page.getByLabel("التعليق بالعربي (اختياري)");
    await captionInput.fill(`غروب الكويت ${suffix}`);
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes(`/api/media/${editableMediaId}`) && res.request().method() === "PATCH" && res.status() === 200,
      ),
      page.getByRole("button", { name: "حفظ التعديلات" }).click(),
    ]);

    await page.reload();
    await expect(page.getByLabel("التعليق بالعربي (اختياري)")).toHaveValue(`غروب الكويت ${suffix}`);

    await page.goto(`/dashboard/media/${usedMediaId}`);
    await expect(page.getByRole("heading", { name: "تفاصيل الملف" })).toBeVisible();
    await expect(page.getByText(/article/)).toBeVisible();
    await expect(page.getByText("ما ينفع تحذف الملف لأنه مستخدم في العناصر المذكورة فوق.")).toBeVisible();
    await expect(page.getByRole("button", { name: "حذف الملف" })).toBeDisabled();
    await expectAccessibleAndNoOverflow(page);
  });

  test("requires credit on public image upload and completes mocked presigned PUT upload (Arabic)", async ({ page, context }) => {
    await context.addCookies([{ name: "kn_session", value: arOwnerToken, domain: "localhost", path: "/" }]);

    let startUploadCalled = false;
    await page.route("**/api/media/uploads", async (route) => {
      if (route.request().method() === "POST") {
        startUploadCalled = true;
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              uploadId: "00000000-0000-7000-8000-000000000123",
              uploadUrl: "https://storage.test/public/originals/00000000-0000-7000-8000-000000000123/test-photo.jpg",
              headers: { "Content-Type": "image/jpeg", "Content-Length": "4" },
              expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
            },
          }),
        });
        return;
      }
      await route.continue();
    });

    await page.route("https://storage.test/**", async (route) => {
      await route.fulfill({ status: 200, body: "" });
    });

    await page.route("**/api/media/uploads/*/complete", async (route) => {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            id: "00000000-0000-7000-8000-000000000123",
            kind: "image",
            bucket: "public",
            status: "processing",
            fileName: "test-photo.jpg",
            mimeType: "image/jpeg",
            bytes: 4,
            altAr: "صورة تجريبية",
            credit: "KUNA",
            urls: {},
            usageCount: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        }),
      });
    });

    await page.goto("/dashboard/media/new");
    await expect(page.getByRole("heading", { name: "رفع ملفات" })).toBeVisible();
    await expectAccessibleAndNoOverflow(page);

    await page.locator('input[type="file"]').setInputFiles({
      name: "test-photo.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
    });

    await expect(page.getByText("test-photo.jpg")).toBeVisible();
    await page.getByRole("button", { name: "رفع ملفات" }).click();

    await expect(page.getByText("لازم تكتب المصدر للصور العامة.")).toBeVisible();
    expect(startUploadCalled).toBe(false);

    await page.getByLabel("النص البديل بالعربي (اختياري)").fill("صورة تجريبية");
    await page.getByLabel("المصدر / الحقوق").fill("KUNA");
    await page.getByRole("button", { name: "رفع ملفات" }).click();

    await expect(page.getByText("انرفع وانحط في طابور المعالجة")).toBeVisible();
    expect(startUploadCalled).toBe(true);
  });

  test("passes accessibility and overflow checks on library, upload, and details pages (English)", async ({ page, context }) => {
    await context.addCookies([{ name: "kn_session", value: arOwnerToken, domain: "localhost", path: "/" }]);

    await page.goto("/dashboard/account");
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("heading", { name: "My account" })).toBeVisible();

    // The dashboard frame's navigation: the sidebar on desktop; on phones the bottom bar shows four pages
    // and the rest, Media library included since the daily brief joined the bar, sit under "More".
    const navigation = page.getByRole("navigation", { name: "Dashboard navigation" });
    const mediaLink = navigation.getByRole("link", { name: "Media library" });
    if (await mediaLink.isVisible()) {
      await mediaLink.click();
    } else {
      await navigation.getByRole("button", { name: "More" }).click();
      await page.getByRole("dialog").getByRole("link", { name: "Media library" }).click();
    }
    await expect(page.getByRole("heading", { name: "Media library" })).toBeVisible();
    await expectAccessibleAndNoOverflow(page);

    await page.getByRole("link", { name: "Upload files" }).click();
    await expect(page.getByRole("heading", { name: "Upload media" })).toBeVisible();
    await expectAccessibleAndNoOverflow(page);

    await page.getByRole("link", { name: "Back to media library" }).click();
    await expect(page.getByRole("heading", { name: "Media library" })).toBeVisible();
    await page.getByPlaceholder("Search by file name, alt text, or caption...").fill(`assembly-${suffix}.jpg`);
    await page.getByText(`assembly-${suffix}.jpg`).click();

    await expect(page.getByRole("heading", { name: "Media details" })).toBeVisible();
    await expect(page.getByText("Used in", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete file" })).toBeDisabled();
    await expectAccessibleAndNoOverflow(page);
  });
});
