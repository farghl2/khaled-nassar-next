import { aiCrawlersValueContract } from "@/shared/contracts/site-settings.contract";
import { AI_CRAWLERS_DEFAULTS } from "../../domain/groups/ai-crawlers";

describe("AI crawler policy shape (site-settings.contract)", () => {
  const valid = () => structuredClone(AI_CRAWLERS_DEFAULTS);

  it("accepts the defaults", () => {
    expect(aiCrawlersValueContract.safeParse(valid()).success).toBe(true);
  });

  it("refuses an extra rule for a bot that has its own switch, or for Googlebot", () => {
    expect(aiCrawlersValueContract.safeParse({ ...valid(), extraRules: [{ userAgent: "gptbot", allow: true }] }).success).toBe(false);
    expect(aiCrawlersValueContract.safeParse({ ...valid(), extraRules: [{ userAgent: "Googlebot", allow: false }] }).success).toBe(false);
  });

  it("refuses a wildcard or spaces in a user agent, the same crawler twice, and more than 20 rules", () => {
    expect(aiCrawlersValueContract.safeParse({ ...valid(), extraRules: [{ userAgent: "*", allow: false }] }).success).toBe(false);
    expect(aiCrawlersValueContract.safeParse({ ...valid(), extraRules: [{ userAgent: "Bad Bot", allow: false }] }).success).toBe(false);
    expect(aiCrawlersValueContract.safeParse({ ...valid(), extraRules: [{ userAgent: "Bytespider", allow: false }, { userAgent: "bytespider", allow: true }] }).success).toBe(false);
    const rules = Array.from({ length: 21 }, (_, index) => ({ userAgent: `Bot${index}`, allow: false }));
    expect(aiCrawlersValueContract.safeParse({ ...valid(), extraRules: rules.slice(0, 20) }).success).toBe(true);
    expect(aiCrawlersValueContract.safeParse({ ...valid(), extraRules: rules }).success).toBe(false);
  });

  it("accepts assistant domains and refuses URLs", () => {
    expect(aiCrawlersValueContract.safeParse({ ...valid(), aiAssistantReferrers: ["chat.mistral.ai"] }).success).toBe(true);
    expect(aiCrawlersValueContract.safeParse({ ...valid(), aiAssistantReferrers: ["https://chatgpt.com/"] }).success).toBe(false);
  });
});
