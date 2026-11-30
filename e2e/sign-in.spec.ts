import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { generate, generateSecret, generateURI, verify } from "otplib";
import QRCode from "qrcode";

const BACKUP_CODES = [
  "aaaa-1111",
  "bbbb-2222",
  "cccc-3333",
  "dddd-4444",
  "eeee-5555",
  "ffff-6666",
  "gggg-7777",
  "hhhh-8888",
  "jjjj-9999",
  "kkkk-0000",
];

async function expectAccessibleAndNoOverflow(page: Page): Promise<void> {
  await expect(page.locator("main > div").first()).toHaveCSS("opacity", "1");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe("F-J01 · Dashboard sign-in flow", () => {
  test("first sign-in: password change, 2FA setup with TOTP, and backup codes", async ({ page }) => {
    const secret = generateSecret();
    const otpauthUrl = generateURI({ issuer: "Khaled Nassar", label: "sara@example.com", secret });
    const qrSvg = await QRCode.toString(otpauthUrl, { type: "svg", margin: 1, errorCorrectionLevel: "M" });

    await page.route("**/api/auth/sign-in", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { next: "change_password" } }),
      });
    });

    await page.route("**/api/auth/password", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { next: "setup_two_factor" } }),
      });
    });

    await page.route("**/api/auth/two-factor/setup", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { otpauthUrl, qrSvg, secret } }),
      });
    });

    await page.route("**/api/auth/two-factor/confirm", async (route) => {
      const body = route.request().postDataJSON() as { code?: string };
      const check = await verify({ secret, token: body.code ?? "", epochTolerance: 30 });
      if (!check.valid) {
        await route.fulfill({
          status: 422,
          contentType: "application/json",
          body: JSON.stringify({
            error: { code: "INVALID_TWO_FACTOR_CODE", message: "Invalid code", fieldErrors: { code: ["invalid"] } },
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { backupCodes: BACKUP_CODES } }),
      });
    });

    // Step 1: Sign in
    await page.goto("/dashboard/sign-in");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expectAccessibleAndNoOverflow(page);

    await page.getByLabel("البريد الإلكتروني").fill("sara@example.com");
    await page.getByLabel("كلمة المرور", { exact: true }).fill("Temp-Pass-1234");
    await page.getByRole("button", { name: "دخول" }).click();

    // Step 2: Change password
    await expect(page).toHaveURL(/\/dashboard\/sign-in\/password/);
    await expectAccessibleAndNoOverflow(page);

    await page.getByLabel("كلمة المرور الجديدة", { exact: true }).fill("Bahar-Gulf-2026!");
    await page.getByLabel("تأكيد كلمة المرور الجديدة", { exact: true }).fill("Bahar-Gulf-2026!");
    await page.getByRole("button", { name: "حفظ كلمة المرور" }).click();

    // Step 3: Set up 2FA
    await expect(page).toHaveURL(/\/dashboard\/sign-in\/two-factor-setup/);
    await expect(page.locator("code")).toHaveText(secret);
    await expectAccessibleAndNoOverflow(page);

    const totpCode = await generate({ secret });
    await page.getByLabel("رمز التحقق (6 أرقام)").fill(totpCode);
    await page.getByRole("button", { name: "تفعيل التحقق" }).click();

    // Backup codes screen
    await expect(page.getByText(BACKUP_CODES[0]!)).toBeVisible();
    await expectAccessibleAndNoOverflow(page);

    const continueButton = page.getByRole("button", { name: "المتابعة إلى لوحة التحكم" });
    await expect(continueButton).toBeDisabled();
    await page.getByRole("checkbox").click();
    await expect(continueButton).toBeEnabled();
    await continueButton.click();

    // Navigates toward /dashboard (protected layout will redirect if no real DB cookie is set)
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("2FA verification supports authenticator and backup code mode", async ({ page }) => {
    const secret = generateSecret();
    await page.route("**/api/auth/two-factor/verify", async (route) => {
      const body = route.request().postDataJSON() as { code?: string; backupCode?: string };
      if (body.backupCode === BACKUP_CODES[0]) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: { next: "done" } }),
        });
        return;
      }
      const check = await verify({ secret, token: body.code ?? "", epochTolerance: 30 });
      if (check.valid) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: { next: "done" } }),
        });
        return;
      }
      await route.fulfill({
        status: 422,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "INVALID_TWO_FACTOR_CODE", message: "Invalid code" } }),
      });
    });

    await page.goto("/dashboard/sign-in/two-factor");
    await expectAccessibleAndNoOverflow(page);

    await page.getByRole("button", { name: "استخدام رمز طوارئ" }).click();
    await page.getByLabel("رمز الطوارئ").fill(BACKUP_CODES[0]!);
    await page.getByRole("button", { name: "تحقق" }).click();

    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("locks account after 5 wrong passwords and shows time left", async ({ page }) => {
    let attempts = 0;
    await page.route("**/api/auth/sign-in", async (route) => {
      attempts += 1;
      if (attempts >= 5) {
        await route.fulfill({
          status: 423,
          headers: { "Retry-After": "900" },
          contentType: "application/json",
          body: JSON.stringify({ error: { code: "ACCOUNT_LOCKED", message: "Account locked" } }),
        });
        return;
      }
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "INVALID_CREDENTIALS", message: "Invalid credentials" } }),
      });
    });

    await page.goto("/dashboard/sign-in");
    await page.getByLabel("البريد الإلكتروني").fill("sara@example.com");

    const alert = page.locator('[role="alert"]:not(#__next-route-announcer__)');

    for (let i = 1; i <= 4; i++) {
      await page.getByLabel("كلمة المرور", { exact: true }).fill(`wrong-pass-${i}`);
      await page.getByRole("button", { name: "دخول" }).click();
      await expect(alert).toContainText("البريد الإلكتروني أو كلمة المرور غير صحيحة");
    }

    await page.getByLabel("كلمة المرور", { exact: true }).fill("wrong-pass-5");
    await page.getByRole("button", { name: "دخول" }).click();
    await expect(alert).toContainText("15 دقيقة");
  });
});
