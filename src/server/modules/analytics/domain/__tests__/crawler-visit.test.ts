import { countedPath, ipSourceOf, isRefused, matchCrawler, type CrawlerPolicyView } from "../crawler-visit";
import { daysBefore, kuwaitDay } from "../kuwait-day";

const policy: CrawlerPolicyView = { bots: { GPTBot: false, "OAI-SearchBot": true }, extraRules: [{ userAgent: "Bytespider", allow: false }, { userAgent: "FriendlyBot", allow: true }] };

describe("crawler visits (spec 11 §3.5)", () => {
  it("matches catalog bots by their token, case-insensitive", () => {
    expect(matchCrawler("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)")).toEqual({ bot: "OAI-SearchBot", group: "answer" });
    expect(matchCrawler("Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)")).toEqual({ bot: "Bingbot", group: "answer" });
    expect(matchCrawler("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.1; +https://openai.com/gptbot)")).toEqual({ bot: "GPTBot", group: "training" });
    expect(matchCrawler("Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)")).toEqual({ bot: "ClaudeBot", group: "training" });
  });

  it("prefers the longer token and needs a whole word", () => {
    expect(matchCrawler("Applebot-Extended/1.0")?.bot).toBe("Applebot-Extended");
    expect(matchCrawler("Mozilla/5.0 (Applebot/0.1)")?.bot).toBe("Applebot");
    expect(matchCrawler("NotGPTBotLike/1.0")).toBeNull();
  });

  it("falls back to the extra rules, then to nothing", () => {
    expect(matchCrawler("Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)", policy.extraRules)).toEqual({ bot: "Bytespider", group: "other" });
    expect(matchCrawler("Mozilla/5.0 (iPhone) Safari/604.1", policy.extraRules)).toBeNull();
    expect(matchCrawler(null)).toBeNull();
    expect(matchCrawler("   ")).toBeNull();
  });

  it("refuses bots the policy switched off and extra rules that disallow", () => {
    expect(isRefused({ bot: "GPTBot", group: "training" }, policy)).toBe(true);
    expect(isRefused({ bot: "OAI-SearchBot", group: "answer" }, policy)).toBe(false);
    expect(isRefused({ bot: "ClaudeBot", group: "training" }, policy)).toBe(false);
    expect(isRefused({ bot: "bytespider", group: "other" }, policy)).toBe(true);
    expect(isRefused({ bot: "FriendlyBot", group: "other" }, policy)).toBe(false);
  });

  it("knows which bots publish their addresses", () => {
    expect(ipSourceOf("OAI-SearchBot")).toBe("openai-searchbot");
    expect(ipSourceOf("ClaudeBot")).toBeNull();
  });

  it("counts the path without its query, at most 300 characters", () => {
    expect(countedPath("/ar/articles/x?utm_source=a")).toBe("/ar/articles/x");
    expect(countedPath(`/${"a".repeat(400)}`)).toHaveLength(300);
    expect(countedPath("")).toBe("/");
  });

  it("uses Kuwait days", () => {
    expect(kuwaitDay(new Date("2026-12-18T20:59:00Z"))).toBe("2026-12-18");
    expect(kuwaitDay(new Date("2026-12-18T21:00:00Z"))).toBe("2026-12-19");
    expect(daysBefore("2026-03-01", 1)).toBe("2026-02-28");
    expect(daysBefore("2026-12-18", 6)).toBe("2026-12-12");
  });
});
