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
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe("F-J33 · F-J34 · F-J35 · Team, roles, and access control", () => {
  let pool: Pool;
  let ownerUserId: string;
  let ownerToken: string;
  let writerUserId: string;
  let writerToken: string;
  const createdEmails: string[] = [];
  const createdRoleKeys: string[] = [];

  test.beforeAll(async () => {
    pool = createPool();
    const ownerRoleRes = await pool.query<{ id: string }>(`SELECT id FROM role WHERE key = 'owner' LIMIT 1`);
    const writerRoleRes = await pool.query<{ id: string }>(`SELECT id FROM role WHERE key = 'writer' LIMIT 1`);
    const ownerRoleId = ownerRoleRes.rows[0]!.id;
    const writerRoleId = writerRoleRes.rows[0]!.id;

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60_000);
    const suffix = crypto.randomUUID().slice(0, 8);

    ownerUserId = crypto.randomUUID();
    ownerToken = `e2e-owner-${suffix}`;
    await pool.query(
      `INSERT INTO app_user (id, name, email, password_hash, role_id, status, must_change_password, two_factor_enabled, dashboard_language, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'active', false, true, 'ar', $6, $6)`,
      [ownerUserId, "E2E Owner", `e2e-owner-${suffix}@example.com`, "e2e-hash", ownerRoleId, now],
    );
    await pool.query(
      `INSERT INTO user_session (id, user_id, token_hash, level, device, country, created_at, updated_at, expires_at, last_seen_at)
       VALUES ($1, $2, $3, 'full', 'Playwright', 'KW', $4, $4, $5, $4)`,
      [crypto.randomUUID(), ownerUserId, sha256(ownerToken), now, expiresAt],
    );

    writerUserId = crypto.randomUUID();
    writerToken = `e2e-writer-${suffix}`;
    await pool.query(
      `INSERT INTO app_user (id, name, email, password_hash, role_id, status, must_change_password, two_factor_enabled, dashboard_language, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'active', false, true, 'ar', $6, $6)`,
      [writerUserId, "E2E Writer", `e2e-writer-${suffix}@example.com`, "e2e-hash", writerRoleId, now],
    );
    await pool.query(
      `INSERT INTO user_session (id, user_id, token_hash, level, device, country, created_at, updated_at, expires_at, last_seen_at)
       VALUES ($1, $2, $3, 'full', 'Playwright', 'KW', $4, $4, $5, $4)`,
      [crypto.randomUUID(), writerUserId, sha256(writerToken), now, expiresAt],
    );
  });

  test.afterAll(async () => {
    const createdRes = createdEmails.length
      ? await pool.query<{ id: string }>(`SELECT id FROM app_user WHERE email = ANY($1)`, [createdEmails])
      : { rows: [] };
    const userIds = [ownerUserId, writerUserId, ...createdRes.rows.map((u) => u.id)];

    await pool.query(`DELETE FROM user_session WHERE user_id = ANY($1)`, [userIds]);
    await pool.end();
  });

  test("F-J33: owner creates a staff member, suspends, and reactivates them", async ({ page, context }, testInfo) => {
    test.setTimeout(60_000);
    await context.addCookies([{ name: "kn_session", value: ownerToken, domain: "localhost", path: "/" }]);

    await page.goto("/dashboard/team");
    await expect(page.getByRole("heading", { name: "الفريق" })).toBeVisible();
    await expectAccessibleAndNoOverflow(page);

    await page.getByRole("link", { name: "إضافة عضو" }).click();
    await expect(page).toHaveURL(/\/dashboard\/team\/new/);
    await expectAccessibleAndNoOverflow(page);

    const unique = `${testInfo.project.name}-${Date.now()}`;
    const email = `sara-${unique}@example.com`;
    createdEmails.push(email);

    await page.getByLabel("الاسم الكامل").fill("سارة الكاتبة");
    await page.getByLabel("البريد الإلكتروني", { exact: true }).fill(email);

    await page.getByRole("combobox").click();
    await page.getByRole("option", { name: /كاتب/ }).click();

    await page.getByRole("button", { name: "توليد كلمة مرور قوية" }).click();
    await page.getByRole("button", { name: "إنشاء الحساب" }).click();

    await expect(page).toHaveURL(/\/dashboard\/team\/[0-9a-f-]+/);
    await expect(page.locator("#edit-staff-name")).toHaveValue("سارة الكاتبة");
    await expectAccessibleAndNoOverflow(page);

    await page.getByRole("button", { name: "إيقاف الحساب" }).click();
    await page.getByRole("button", { name: "تأكيد" }).click();
    await expect(page.getByText("هذا الحساب موقوف حاليًا ولا يمكنه تسجيل الدخول.")).toBeVisible();

    await page.getByRole("button", { name: "إعادة التفعيل" }).click();
    await page.getByRole("button", { name: "تأكيد" }).click();
    await expect(page.getByText("هذا الحساب موقوف حاليًا ولا يمكنه تسجيل الدخول.")).toBeHidden();
  });

  test("F-J34: owner creates a custom role without publish permission", async ({ page, context }, testInfo) => {
    await context.addCookies([{ name: "kn_session", value: ownerToken, domain: "localhost", path: "/" }]);

    await page.goto("/dashboard/roles");
    await expect(page.getByRole("heading", { name: "الأدوار والصلاحيات" })).toBeVisible();
    await expectAccessibleAndNoOverflow(page);

    await page.getByRole("link", { name: "دور جديد" }).click();
    await expect(page).toHaveURL(/\/dashboard\/roles\/new/);
    await expectAccessibleAndNoOverflow(page);

    const suffix = `${testInfo.project.name}-${Date.now()}`;
    const roleEn = `Desk Reviewer ${suffix}`;
    createdRoleKeys.push(`role-desk-reviewer-${suffix.toLowerCase()}`);

    await page.getByLabel("الاسم بالعربي").fill(`مراجع ${suffix}`);
    await page.getByLabel("الاسم بالإنجليزي").fill(roleEn);
    await page.getByRole("button", { name: "إنشاء الدور" }).click();

    await expect(page).toHaveURL(/\/dashboard\/roles\/[0-9a-f-]+/);
    await page.goto("/dashboard/roles");
    await expect(page.getByText(`مراجع ${suffix}`)).toBeVisible();
  });

  test("F-J35: writer does not see Team/Roles in nav and sees NoAccessScreen on /dashboard/team and /dashboard/roles", async ({ page, context }) => {
    await context.addCookies([{ name: "kn_session", value: writerToken, domain: "localhost", path: "/" }]);

    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "لوحة التحكم" })).toBeVisible();
    await expect(page.getByRole("link", { name: "الفريق" })).toBeHidden();
    await expect(page.getByRole("link", { name: "الأدوار والصلاحيات" })).toBeHidden();

    await page.goto("/dashboard/team");
    await expect(page.getByRole("heading", { name: "ما عندك صلاحية لهذا القسم" })).toBeVisible();
    await expectAccessibleAndNoOverflow(page);

    await page.goto("/dashboard/roles");
    await expect(page.getByRole("heading", { name: "ما عندك صلاحية لهذا القسم" })).toBeVisible();
    await expectAccessibleAndNoOverflow(page);
  });
});
