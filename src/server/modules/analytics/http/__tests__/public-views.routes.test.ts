import { FixedClock } from "@/server/platform/clock/fixed-clock";
import { RecordArticleView } from "../../application/article-views.use-cases";
import { InMemoryArticleViewCounter, InMemoryPublishedArticles } from "../../application/__tests__/fakes/in-memory-analytics";
import { createRecordArticleViewHandler, createViewRateLimit } from "../public-views.routes";

const SITE = "http://localhost:3000";
const ARTICLE = "0193f000-0000-7000-8000-00000000000a";
const BROWSER = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";

function kit() {
  const counter = new InMemoryArticleViewCounter();
  const useCase = new RecordArticleView(counter, new InMemoryPublishedArticles(new Set([`${ARTICLE}|ar`])), new FixedClock(new Date("2026-12-18T10:00:00Z")));
  return { counter, post: createRecordArticleViewHandler(() => useCase) };
}

const beacon = (body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${SITE}/api/public/views`, {
    method: "POST",
    headers: { Origin: SITE, "Content-Type": "application/json", "User-Agent": BROWSER, "X-Forwarded-For": "203.0.113.9", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

describe("POST /api/public/views (spec 11 §5)", () => {
  it("answers 204, never cached, and counts a reader's view", async () => {
    const { counter, post } = kit();
    const response = await post(beacon({ articleId: ARTICLE, language: "ar" }));
    expect(response.status).toBe(204);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(counter.rows.get(`${ARTICLE}|ar|2026-12-18`)).toBe(1);
  });

  it("answers 204 without counting for bots and staff", async () => {
    const { counter, post } = kit();
    expect((await post(beacon({ articleId: ARTICLE, language: "ar" }, { "User-Agent": "curl/8.0" }))).status).toBe(204);
    expect((await post(beacon({ articleId: ARTICLE, language: "ar" }, { Cookie: "kn_session=abc" }))).status).toBe(204);
    expect(counter.rows.size).toBe(0);
  });

  it("refuses another site (403), a non-JSON body (415), a big body (413) and a bad body (422)", async () => {
    const { post } = kit();
    expect((await post(beacon({ articleId: ARTICLE, language: "ar" }, { Origin: "https://evil.example" }))).status).toBe(403);
    expect((await post(beacon("x", { "Content-Type": "text/plain" }))).status).toBe(415);
    expect((await post(beacon({ articleId: ARTICLE, language: "ar", pad: "x".repeat(2000) }))).status).toBe(413);
    expect((await post(beacon({ articleId: "nope", language: "fr" }))).status).toBe(422);
  });

  it("ignores more than 120 views a minute from one address", () => {
    let now = 0;
    const allow = createViewRateLimit(() => now);
    const answers = Array.from({ length: 121 }, () => allow("203.0.113.9"));
    expect(answers.filter(Boolean)).toHaveLength(120);
    expect(allow("198.51.100.1")).toBe(true);
    expect(allow(null)).toBe(true);
    now = 60_000;
    expect(allow("203.0.113.9")).toBe(true);
  });
});
