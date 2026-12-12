import crypto from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { Pool } from "pg";
import { waitForHydration } from "./support/hydration";

/**
 * F-J12 (manage sections and tags) and the section, tag and opinion pages of F-R04 (spec 04 §9).
 * Article-dependent steps (delete refused while a section has articles, tag pages with articles, the
 * TagPicker in the editor) need spec 03 and are covered by use case and route tests until it is merged.
 */
const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest("hex");

async function expectAccessibleAndNoOverflow(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).exclude("[data-sonner-toast]").analyze();
  expect(results.violations).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe("F-J12 · Sections and tags", () => {
  // Whole flows with several axe scans; the phone project is slower.
  test.setTimeout(90_000);
  let pool: Pool;
  let suffix: string;
  const users: Record<"owner" | "writer", { id: string; token: string }> = { owner: { id: "", token: "" }, writer: { id: "", token: "" } };

  test.beforeAll(async () => {
    pool = new Pool({ connectionString: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5442/khaled_nassar" });
    suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 8).replace(/^[0-9]/, "a");
    const now = new Date();
    for (const role of ["owner", "writer"] as const) {
      const { rows } = await pool.query<{ id: string }>(`SELECT id FROM role WHERE key = $1 LIMIT 1`, [role]);
      const id = crypto.randomUUID();
      const token = `e2e-taxonomy-${role}-${suffix}`;
      await pool.query(
        `INSERT INTO app_user (id, name, email, password_hash, role_id, status, must_change_password, two_factor_enabled, dashboard_language, created_at, updated_at)
         VALUES ($1, $2, $3, 'e2e-hash', $4, 'active', false, true, 'ar', $5, $5)`,
        [id, `E2E Taxonomy ${role}`, `e2e-taxonomy-${role}-${suffix}@example.com`, rows[0]!.id, now],
      );
      await pool.query(
        `INSERT INTO user_session (id, user_id, token_hash, level, device, country, created_at, updated_at, expires_at, last_seen_at)
         VALUES ($1, $2, $3, 'full', 'Playwright', 'KW', $4, $4, $5, $4)`,
        [crypto.randomUUID(), id, sha256(token), now, new Date(now.getTime() + 86_400_000)],
      );
      users[role] = { id, token };
    }
    // A section above the ones the tests add, so "move up" is always possible (CI starts with an empty database).
    await pool.query(
      `INSERT INTO section (id, slug, name_ar, name_en, name_ar_key, name_en_key, menu_position, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $3, $5, (SELECT COALESCE(MAX(menu_position), 0) + 1 FROM section), now(), now())`,
      [crypto.randomUUID(), `filler-${suffix}`, `قسم ${suffix}`, `Filler ${suffix}`, `filler ${suffix}`],
    );
  });

  test.afterAll(async () => {
    // Audit entries point to these users and can't be deleted, so the users stay; their sessions go.
    await pool.query(`DELETE FROM user_session WHERE user_id = ANY($1)`, [[users.owner.id, users.writer.id]]);
    await pool.query(`DELETE FROM redirect WHERE from_path LIKE $1`, [`%${suffix}%`]);
    await pool.query(`UPDATE tag SET merged_into_id = NULL WHERE slug LIKE $1`, [`%${suffix}%`]);
    await pool.query(`DELETE FROM tag WHERE slug LIKE $1`, [`%${suffix}%`]);
    await pool.query(`DELETE FROM section WHERE slug LIKE $1`, [`%${suffix}%`]);
    await pool.end();
  });

  const signIn = (context: BrowserContext, role: "owner" | "writer") =>
    context.addCookies([{ name: "kn_session", value: users[role].token, domain: "localhost", path: "/" }]);

  test("add, reorder, rename and delete a section; the old link redirects", async ({ page, context }, info) => {
    const word = `${info.project.name}${suffix}`;
    const nameEn = `Sports ${word}`;
    await signIn(context, "owner");

    await page.goto("/dashboard/sections/new");
    await waitForHydration(page);
    await page.getByLabel("الاسم بالعربي").fill(`رياضة ${word}`);
    await page.getByLabel("الاسم بالإنجليزي").fill(nameEn);
    await expect(page.getByRole("textbox", { name: "الرابط" })).toHaveValue(`sports-${word}`);
    await expectAccessibleAndNoOverflow(page);
    await page.getByRole("button", { name: "أضف القسم" }).click();

    await expect(page).toHaveURL(/\/dashboard\/sections$/);
    const row = page.getByRole("listitem").filter({ hasText: nameEn });
    await expect(row).toBeVisible();
    // Desktop and phone run at once on the same list, so check the server's answer, not an absolute position.
    const reordered = page.waitForResponse((response) => response.url().endsWith("/api/sections/order") && response.request().method() === "PUT");
    await row.getByRole("button", { name: "طلّعه فوق" }).click();
    const response = await reordered;
    expect(response.status()).toBe(200);
    const body = (await response.json()) as { data: { nameEn: string; menuPosition: number }[] };
    const names = body.data.map((section) => section.nameEn);
    expect(names.indexOf(nameEn)).toBeLessThan(names.length - 1);
    await expectAccessibleAndNoOverflow(page);

    await row.getByRole("link", { name: /تعديل/ }).click();
    await expect(page).toHaveURL(/\/dashboard\/sections\/[0-9a-f-]+\/edit$/);
    await waitForHydration(page);
    await page.getByRole("textbox", { name: "الرابط" }).fill(`games-${word}`);
    await expect(page.getByText("الرابط القديم بيتحول للجديد تلقائياً")).toBeVisible();
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page.getByText("انحفظ القسم")).toBeVisible();
    await expectAccessibleAndNoOverflow(page);

    const old = await page.request.get(`/ar/sections/sports-${word}`, { maxRedirects: 0 });
    expect(old.status()).toBe(301);
    expect(old.headers().location).toContain(`/ar/sections/games-${word}`);
    await page.goto(`/en/sections/sports-${word}`);
    await expect(page).toHaveURL(new RegExp(`/en/sections/games-${word}$`));
    await expect(page.getByRole("heading", { level: 1, name: nameEn })).toBeVisible();
    // The list's first view and the streamed view for the URL are both in the page until React swaps them.
    await expect(page.getByText("Nothing published in this section yet").filter({ visible: true })).toBeVisible();
    await expectAccessibleAndNoOverflow(page);

    await page.goto("/dashboard/sections");
    await page.getByRole("listitem").filter({ hasText: nameEn }).getByRole("link", { name: /تعديل/ }).click();
    await page.getByRole("button", { name: "احذف القسم" }).click();
    await page.getByRole("button", { name: "إي، احذف" }).click();
    await expect(page).toHaveURL(/\/dashboard\/sections$/);
    await expect(page.getByRole("listitem").filter({ hasText: nameEn })).toHaveCount(0);
  });

  test("add tags, find one by a differently spelled Arabic name, merge them and delete the kept one", async ({ page, context }, info) => {
    const word = `${info.project.name}${suffix}`;
    await signIn(context, "owner");

    for (const [nameAr, nameEn] of [[`الإسكان ${word}`, `Housing ${word}`], [`السكن ${word}`, `Homes ${word}`]] as const) {
      await page.goto("/dashboard/tags/new");
      await waitForHydration(page);
      await page.getByLabel("الاسم بالعربي").fill(nameAr);
      await page.getByLabel("الاسم بالإنجليزي").fill(nameEn);
      await page.getByRole("radio", { name: "موضوع" }).click();
      await page.getByRole("button", { name: "أضف الوسم" }).click();
      await expect(page).toHaveURL(/\/dashboard\/tags$/);
    }

    await page.getByRole("searchbox").fill(`اسكان ${word}`);
    await expect(page.getByRole("listitem").filter({ hasText: `Housing ${word}` })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: `Homes ${word}` })).toHaveCount(0);
    await expectAccessibleAndNoOverflow(page);

    await page.getByRole("searchbox").fill(word);
    await page.getByRole("link", { name: `دمج: السكن ${word}` }).click();
    await expect(page).toHaveURL(/\/dashboard\/tags\/[0-9a-f-]+\/merge$/);
    await waitForHydration(page);
    await page.getByRole("main").getByRole("combobox").fill(`Housing ${word}`);
    await page.getByRole("option", { name: new RegExp(`Housing ${word}`) }).click();
    await expect(page.getByText("ما تقدر ترجع عن الدمج")).toBeVisible();
    // The Merge button fades in from its disabled look; scan once the fade is over.
    const mergeButton = page.getByRole("button", { name: "ادمج" });
    await expect(mergeButton).toBeEnabled();
    await expect.poll(() => mergeButton.evaluate((element) => getComputedStyle(element).opacity)).toBe("1");
    await expectAccessibleAndNoOverflow(page);
    await mergeButton.click();
    await expect(page).toHaveURL(/\/dashboard\/tags\/[0-9a-f-]+\/edit$/);
    await expect(page.getByLabel("الاسم بالإنجليزي")).toHaveValue(`Housing ${word}`);

    const old = await page.request.get(`/ar/tags/homes-${word}`, { maxRedirects: 0 });
    expect(old.status()).toBe(301);
    expect(old.headers().location).toContain(`/ar/tags/housing-${word}`);

    await page.getByRole("button", { name: "احذف الوسم" }).click();
    await page.getByRole("button", { name: "إي، احذف" }).click();
    await expect(page).toHaveURL(/\/dashboard\/tags$/);
  });

  test("a writer can't open the sections and tags screens", async ({ page, context }) => {
    await signIn(context, "writer");
    for (const path of ["/dashboard/sections", "/dashboard/tags"]) {
      await page.goto(path);
      await expect(page.getByText("ما عندك صلاحية لهذا القسم")).toBeVisible();
    }
  });

  test("the opinion page and an unknown section render without layout problems", async ({ page }) => {
    await page.goto("/ar/opinion");
    await expect(page.getByRole("heading", { level: 1, name: "رأي وتحليل" })).toBeVisible();
    await expectAccessibleAndNoOverflow(page);
    await page.goto(`/en/sections/missing-${suffix}`);
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  });
});
