import { expect, test } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { pool, signIn, staff } from "./support/staff";

/**
 * Spec 08 · AI crawler policy (A-SET-03, the "Settings → AI crawlers" branch of F-J24). The policy is one
 * shared group, so the saving flow runs on the desktop project only and puts the defaults back at the end.
 */

async function resetPolicy() {
  await pool.query("DELETE FROM setting_change WHERE setting_key = 'ai_crawlers'");
  await pool.query("DELETE FROM site_setting WHERE key = 'ai_crawlers'");
}

const robotsGroup = (text: string, userAgent: string) => text.split("\n\n").find((group) => group.startsWith(`User-agent: ${userAgent}\n`)) ?? "";

test.describe("settings: AI crawlers", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(({ isMobile }) => isMobile, "Saves the shared policy: desktop only (the phone layout is scanned in site-settings.spec.ts)");
  test.afterAll(async ({}, testInfo) => {
    if (testInfo.project.name === "desktop") await resetPolicy();
  });

  test("A-SET-03: training bots are blocked until the journalist decides; the dashboard is always blocked", async ({ request }) => {
    await resetPolicy();
    const text = await (await request.get("/robots.txt")).text();
    expect(robotsGroup(text, "GPTBot")).toContain("Disallow: /\n");
    expect(robotsGroup(text, "OAI-SearchBot")).toContain("Allow: /\n");
    expect(robotsGroup(text, "*")).toContain("Disallow: /dashboard");
    expect(robotsGroup(text, "*")).toContain("Disallow: /api");
    expect(text).not.toMatch(/User-agent: Googlebot\n/);
  });

  test("A-SET-03: the first-visit question, then allowing and blocking GPTBot changes robots.txt", async ({ page, context, baseURL, request }) => {
    await resetPolicy();
    await signIn(context, await staff("owner"), baseURL!);
    await page.goto("/dashboard/settings/ai-crawlers");
    await waitForHydration(page);

    await expect(page.getByRole("heading", { name: "تسمح لبوتات التدريب تقرا موقعك؟" })).toBeVisible();
    await page.getByRole("button", { name: "خلها ممنوعة" }).click();
    await expect(page.getByRole("heading", { name: "تسمح لبوتات التدريب تقرا موقعك؟" })).toHaveCount(0);

    const gptBot = page.getByRole("switch", { name: "السماح لـ GPTBot" });
    await expect(gptBot).toHaveAttribute("aria-checked", "false");
    await gptBot.click();
    await expect(page.getByLabel("robots.txt")).toContainText("User-agent: GPTBot\nAllow: /");
    await page.getByRole("button", { name: "احفظ" }).first().click();
    await expect(page.getByText("انحفظ · الموقع تحدّث")).toBeVisible();
    await expect.poll(async () => robotsGroup(await (await request.get("/robots.txt")).text(), "GPTBot")).toContain("Allow: /\n");

    await gptBot.click();
    await page.getByRole("button", { name: "احفظ" }).first().click();
    await expect.poll(async () => robotsGroup(await (await request.get("/robots.txt")).text(), "GPTBot")).toContain("Disallow: /\n");
    await expect.poll(async () => robotsGroup(await (await request.get("/robots.txt")).text(), "GPTBot")).toContain("Disallow: /dashboard");
  });

  test("A-SET-03: an extra rule for a bot with its own switch is refused; the check reports each answer bot", async ({ page, context, baseURL }) => {
    await signIn(context, await staff("owner"), baseURL!);
    await page.goto("/dashboard/settings/ai-crawlers");
    await waitForHydration(page);

    await page.getByRole("button", { name: "أضف قاعدة" }).click();
    await page.locator("#extra-rule-0").fill("GPTBot");
    await page.getByRole("button", { name: "احفظ" }).first().click();
    await expect(page.getByText("انحفظ · الموقع تحدّث")).toHaveCount(0);
    await page.getByRole("button", { name: /احذف قاعدة/ }).click();

    await page.getByRole("button", { name: "افحص", exact: true }).click();
    await expect(page.getByText(/آخر فحص:/)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("OAI-SearchBot", { exact: true }).last()).toBeVisible();
  });

  test("a staff member without siteAi can't open the screen", async ({ page, context, baseURL }) => {
    await signIn(context, await staff(["siteSocial"]), baseURL!);
    await page.goto("/dashboard/settings/ai-crawlers");
    await expect(page.getByText("ما عندك صلاحية لهذا القسم")).toBeVisible();
  });
});
