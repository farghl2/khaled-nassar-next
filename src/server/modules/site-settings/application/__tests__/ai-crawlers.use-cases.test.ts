import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { AI_CRAWLERS } from "@/shared/vocabulary/ai-crawlers";
import { AI_CRAWLERS_DEFAULTS } from "../../domain/groups/ai-crawlers";
import { SEO_DEFAULTS } from "../../domain/groups/seo";
import { AI_CRAWLER_CHECK, AiCrawlerPolicy, CheckAiCrawlerAccess, GetAiCrawlerCheck, GetAiCrawlerPolicy, readProbeAnswer } from "../ai-crawlers.use-cases";
import type { CrawlerProbe, CrawlerProbeAnswer } from "../ports/site-settings-ports";
import { GetRobotsTxt } from "../seo.use-cases";
import { InMemorySiteStatus } from "./fakes/in-memory-site-settings";
import { actorWith, owner, siteSettingsKit, socialOnly } from "./site-settings-test-kit";

const SITE = "https://example.com";
const ANSWER_BOTS = AI_CRAWLERS.filter((crawler) => crawler.group === "answer").map((crawler) => crawler.userAgent);

/** Answers per user agent; unknown agents get 200. */
class ScriptedProbe implements CrawlerProbe {
  calls: { userAgent: string; url: string }[] = [];
  constructor(private readonly answers: Record<string, CrawlerProbeAnswer> = {}) {}
  async fetchAs(userAgent: string, url: string) {
    this.calls.push({ userAgent, url });
    return this.answers[userAgent] ?? { status: 200, cloudflareMitigated: false };
  }
}

function checkKit(answers: Record<string, CrawlerProbeAnswer> = {}, indexable = true) {
  const k = siteSettingsKit();
  const status = new InMemorySiteStatus();
  const probe = new ScriptedProbe(answers);
  const robots = new GetRobotsTxt(k.settings, new AiCrawlerPolicy(k.settings), { indexable }, SITE);
  return { ...k, status, probe, check: new CheckAiCrawlerAccess(k.settings, robots, probe, status, k.clock, SITE) };
}

describe("robots.txt from the AI crawler policy (A-SET-03)", () => {
  it("blocks training bots before the journalist decides, and follows a saved switch", async () => {
    const k = checkKit();
    const robots = new GetRobotsTxt(k.settings, new AiCrawlerPolicy(k.settings), { indexable: true }, SITE);
    expect(await robots.execute()).toContain("User-agent: GPTBot\nDisallow: /\n");
    await k.save.execute(owner, { key: "ai_crawlers", value: { ...AI_CRAWLERS_DEFAULTS, bots: { ...AI_CRAWLERS_DEFAULTS.bots, GPTBot: true } }, version: 0 });
    expect(await robots.execute()).toContain("User-agent: GPTBot\nAllow: /\n");
    expect(k.revalidator.tags.at(-1)).toBe("settings:ai_crawlers");
  });

  it("closes the site to every bot while it is hidden from search", async () => {
    const k = checkKit();
    k.settings.rows.set("seo", { key: "seo", value: { ...SEO_DEFAULTS, hideFromSearch: true }, version: 1, updatedAt: new Date(), updatedBy: "u-owner" });
    const robots = new GetRobotsTxt(k.settings, new AiCrawlerPolicy(k.settings), { indexable: true }, SITE);
    expect(await robots.execute()).toBe("User-agent: *\nDisallow: /\n");
  });
});

describe("GetAiCrawlerPolicy (spec 11 §2.4)", () => {
  it("gives the defaults before a save and the saved policy after", async () => {
    const k = checkKit();
    const policy = new GetAiCrawlerPolicy(k.settings);
    expect(await policy.execute()).toEqual(AI_CRAWLERS_DEFAULTS);
    const saved = { ...AI_CRAWLERS_DEFAULTS, bots: { ...AI_CRAWLERS_DEFAULTS.bots, GPTBot: true }, extraRules: [{ userAgent: "Bytespider", allow: false }] };
    await k.save.execute(owner, { key: "ai_crawlers", value: saved, version: 0 });
    expect(await policy.execute()).toMatchObject({ bots: { GPTBot: true }, extraRules: [{ userAgent: "Bytespider", allow: false }] });
  });
});

describe("CheckAiCrawlerAccess (spec 08 §2.13)", () => {
  it("asks for the Arabic home as each allowed answer bot, never as a training bot", async () => {
    const k = checkKit();
    const check = await k.check.execute(owner);
    expect(k.probe.calls.map((call) => call.userAgent).sort()).toEqual([...ANSWER_BOTS].sort());
    expect(new Set(k.probe.calls.map((call) => call.url))).toEqual(new Set([`${SITE}/ar`]));
    expect(check.results.every((row) => row.result === "allowed")).toBe(true);
    expect(check.checkedAt).toBe("2026-12-12T10:00:00.000Z");
  });

  it("reports a Cloudflare block, another block and a timeout", async () => {
    const k = checkKit({
      PerplexityBot: { status: 403, cloudflareMitigated: true },
      "Claude-User": { status: 403, cloudflareMitigated: false },
      Bingbot: { status: null, cloudflareMitigated: false },
    });
    const results = Object.fromEntries((await k.check.execute(owner)).results.map((row) => [row.userAgent, row.result]));
    expect(results).toMatchObject({ PerplexityBot: "blocked_by_cdn", "Claude-User": "blocked_by_cdn", Bingbot: "error", "OAI-SearchBot": "allowed" });
  });

  it("doesn't fetch as a bot our own robots.txt refuses", async () => {
    const k = checkKit({}, false);
    const results = (await k.check.execute(owner)).results;
    expect(k.probe.calls).toHaveLength(0);
    expect(results.every((row) => row.result === "blocked_by_robots")).toBe(true);
  });

  it("skips answer bots the journalist switched off", async () => {
    const k = checkKit();
    await k.save.execute(owner, { key: "ai_crawlers", value: { ...AI_CRAWLERS_DEFAULTS, bots: { ...AI_CRAWLERS_DEFAULTS.bots, Bingbot: false } }, version: 0 });
    await k.check.execute(owner);
    expect(k.probe.calls.map((call) => call.userAgent)).not.toContain("Bingbot");
  });

  it("keeps the last result for the screen", async () => {
    const k = checkKit();
    const check = await k.check.execute(owner);
    expect(k.status.rows.get(AI_CRAWLER_CHECK)).toEqual(check);
    expect(await new GetAiCrawlerCheck(k.status).execute(actorWith(["siteAi"]))).toEqual(check);
    expect(await new GetAiCrawlerCheck(new InMemorySiteStatus()).execute(owner)).toEqual({ checkedAt: null, results: [] });
  });

  it("needs siteAi", async () => {
    const k = checkKit();
    await expect(k.check.execute(socialOnly)).rejects.toBeInstanceOf(PermissionDeniedError);
    await expect(new GetAiCrawlerCheck(k.status).execute(socialOnly)).rejects.toBeInstanceOf(PermissionDeniedError);
  });

  it("reads 2xx and 3xx as allowed and other answers as errors", () => {
    expect(readProbeAnswer({ status: 301, cloudflareMitigated: false })).toBe("allowed");
    expect(readProbeAnswer({ status: 500, cloudflareMitigated: false })).toBe("error");
    expect(readProbeAnswer({ status: 429, cloudflareMitigated: false })).toBe("blocked_by_cdn");
    expect(readProbeAnswer({ status: 503, cloudflareMitigated: true })).toBe("blocked_by_cdn");
  });
});
