import { expect, test } from "@playwright/test";
import { waitForHydration } from "./support/hydration";
import { pool, signIn, staff } from "./support/staff";

/**
 * Spec 09 phase 1 · F-R09 (contact), F-S07 (inbox) and R-SEARCH-01 (search page states). The contact
 * message is sent through the public API (the contact page is published by the owner, not by this test),
 * then handled in the dashboard. Rows made here are removed at the end.
 */
const NAME = "E2E قارئ";

async function cleanUp() {
  await pool.query("DELETE FROM contact_message WHERE name LIKE 'E2E%'");
  await pool.query("DELETE FROM rate_limit_hit WHERE key LIKE 'form:contact:%' OR key LIKE 'search:ip:%'");
}

test.describe("readers: contact message to the inbox", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(({ isMobile }) => isMobile, "Shares the contact form's rate limit and rows: desktop only");
  test.beforeAll(cleanUp);
  test.afterAll(cleanUp);

  test("a reader sends a message; staff read it, mark it replied and archive it", async ({ page, context, baseURL }) => {
    const ticket = await page.request.get("/api/public/forms/ticket?form=contact");
    expect(ticket.status()).toBe(200);
    expect(ticket.headers()["cache-control"]).toContain("no-store");
    const { data } = (await ticket.json()) as { data: { ticket: string } };
    // A ticket younger than 3 seconds is treated as a bot (§3.6).
    await page.waitForTimeout(3_200);
    const text = `رسالة تجربة ${Date.now()} عن الموضوع`;
    const sent = await page.request.post("/api/public/contact-messages", {
      headers: { Origin: new URL(baseURL!).origin },
      data: { type: "tip", name: NAME, contact: "99887766", message: text, language: "ar", ticket: data.ticket, website: "" },
    });
    expect(sent.status()).toBe(202);
    expect(await sent.json()).toEqual({ data: { received: true } });

    // A write from another site is refused.
    expect((await page.request.post("/api/public/contact-messages", { headers: { Origin: "https://evil.test" }, data: {} })).status()).toBe(403);

    await signIn(context, await staff(["messages"]), baseURL!);
    await page.goto("/dashboard/inbox");
    await expect(page).toHaveURL(/\/dashboard\/inbox\/messages/);
    const row = page.getByRole("link").filter({ hasText: NAME });
    await expect(row).toBeVisible();
    await row.click();
    await expect(page).toHaveURL(/\/dashboard\/inbox\/messages\/[0-9a-f-]+$/);
    await waitForHydration(page);
    // The message's own paragraph, not the list row's preview of it.
    await expect(page.getByRole("paragraph").filter({ hasText: text })).toBeVisible();
    // The phone number became a WhatsApp and a call link.
    await expect(page.getByRole("link", { name: "واتساب" })).toHaveAttribute("href", "https://wa.me/96599887766");
    await expect(page.getByRole("link", { name: "اتصال" })).toHaveAttribute("href", "tel:+96599887766");

    await page.getByRole("button", { name: "علّمها انرد عليها" }).click();
    await expect(page.getByRole("button", { name: "ما انرد عليها" })).toBeVisible();
    await page.getByRole("button", { name: "أرشف" }).click();
    await expect(page.getByRole("button", { name: "رجّعها" })).toBeVisible();

    // The buttons change at once (optimistic); the saved row follows when the request lands.
    const stored = async () => (await pool.query<{ status: string; replied_at: Date | null }>("SELECT status, replied_at FROM contact_message WHERE message = $1", [text])).rows[0];
    await expect.poll(async () => (await stored())?.status).toBe("archived");
    expect((await stored())?.replied_at).not.toBeNull();
  });
});

test.describe("readers: search page", () => {
  test("shows the hint, the too-short message and nothing found, and is never indexed", async ({ page }) => {
    await page.goto("/ar/search");
    await expect(page.getByRole("heading", { level: 1, name: "دوّر" })).toBeVisible();
    // Scoped to the page content: while the result streams in, React briefly holds a hidden copy of it.
    await expect(page.locator("#content").getByText("جرّب «الاعلام» بدون همزة، البحث يفهمها.")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

    await page.goto("/ar/search?q=%D8%A7");
    await expect(page.getByText("اكتب حرفين على الأقل")).toBeVisible();

    await page.goto("/ar/search?q=zzqxwv");
    await expect(page.getByText("ما لقينا شي")).toBeVisible();
    // The box keeps the term, and the header's search link points here.
    await expect(page.getByRole("searchbox")).toHaveValue("zzqxwv");
    await expect(page.getByRole("banner").getByRole("link", { name: "دوّر" })).toHaveAttribute("href", "/ar/search");

    // Filters are chips (links) that keep the term; only the chosen one is marked, and a new term keeps it.
    const period = page.getByRole("navigation", { name: "الفترة" });
    await expect(period.getByRole("link", { name: "أي وقت" })).toHaveAttribute("aria-current", "true");
    await period.getByRole("link", { name: "آخر أسبوع" }).click();
    await expect(page).toHaveURL(/q=zzqxwv.*period=week/);
    await expect(page.getByRole("navigation", { name: "الفترة" }).getByRole("link", { name: "آخر أسبوع" })).toHaveAttribute("aria-current", "true");
    await page.getByRole("searchbox").fill("zzqxwz");
    await page.getByRole("searchbox").press("Enter");
    await expect(page).toHaveURL(/q=zzqxwz.*period=week/);
  });
});
