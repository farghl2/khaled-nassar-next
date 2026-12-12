import { AI_CRAWLERS } from "@/shared/vocabulary/ai-crawlers";
import { buildRobotsTxt, robotsAllows } from "@/shared/vocabulary/robots-txt";
import { AI_CRAWLERS_DEFAULTS, aiCrawlersGroup, crawlerRules } from "../groups/ai-crawlers";
import { normaliseValue } from "../settings-value";

const SITEMAP = "https://example.com/sitemap.xml";

describe("AI crawler policy (A-SET-03, spec 08 §2.12, §3.7)", () => {
  it("allows answer bots and blocks training bots by default (owner decision 2026-12-12)", () => {
    for (const crawler of AI_CRAWLERS) expect(AI_CRAWLERS_DEFAULTS.bots[crawler.userAgent]).toBe(crawler.group === "answer");
  });

  it("never lists Googlebot: blocking it would take the site out of Google", () => {
    expect(AI_CRAWLERS.map((crawler) => crawler.userAgent.toLowerCase())).not.toContain("googlebot");
  });

  it("gives every catalog bot a default when the saved policy predates it, and drops bots no longer listed", () => {
    const value = normaliseValue(aiCrawlersGroup, { bots: { GPTBot: true, RetiredBot: false }, extraRules: [], aiAssistantReferrers: [] });
    expect(value.bots.GPTBot).toBe(true);
    expect(value.bots.ClaudeBot).toBe(false);
    expect(value.bots["OAI-SearchBot"]).toBe(true);
    expect(Object.keys(value.bots)).not.toContain("RetiredBot");
  });

  it("puts one group per bot in catalog order, then the extra rules", () => {
    const rules = crawlerRules({ ...AI_CRAWLERS_DEFAULTS, extraRules: [{ userAgent: "Bytespider", allow: false }] });
    expect(rules.map((rule) => rule.userAgent)).toEqual([...AI_CRAWLERS.map((crawler) => crawler.userAgent), "Bytespider"]);
  });

  it("writes Disallow for a blocked bot and keeps the dashboard blocked for everyone", () => {
    const text = buildRobotsTxt({ indexable: true, crawlers: crawlerRules({ ...AI_CRAWLERS_DEFAULTS, bots: { ...AI_CRAWLERS_DEFAULTS.bots, GPTBot: false } }), sitemapUrl: SITEMAP });
    expect(text).toContain("User-agent: GPTBot\nDisallow: /\n");
    expect(robotsAllows(text, "GPTBot", "/ar")).toBe(false);
    expect(robotsAllows(text, "OAI-SearchBot", "/ar")).toBe(true);
    expect(robotsAllows(text, "OAI-SearchBot", "/dashboard/settings")).toBe(false);
    expect(robotsAllows(text, "SomeBrowser", "/api/settings")).toBe(false);
    expect(robotsAllows(text, "SomeBrowser", "/en/about")).toBe(true);
  });

  it("reads a hidden site as closed to every bot", () => {
    const text = buildRobotsTxt({ indexable: false, crawlers: crawlerRules(AI_CRAWLERS_DEFAULTS), sitemapUrl: SITEMAP });
    expect(robotsAllows(text, "OAI-SearchBot", "/ar")).toBe(false);
  });

  it("lets the most specific rule win, Allow on a tie", () => {
    const text = "User-agent: *\nDisallow: /a\nAllow: /a/b\n\nUser-agent: x\nAllow: /\nDisallow: /\n";
    expect(robotsAllows(text, "y", "/a/b/c")).toBe(true);
    expect(robotsAllows(text, "y", "/a/c")).toBe(false);
    expect(robotsAllows(text, "x", "/")).toBe(true);
  });
});
