import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import type { AiCrawlerSettings } from "@/shared/contracts/site-settings.contract";
import { AI_CRAWLERS_DEFAULTS, type AiCrawlersValue } from "../../domain/groups/ai-crawlers";
import { AiCrawlerPolicy, CheckAiCrawlerAccess, GetAiCrawlerCheck } from "../../application/ai-crawlers.use-cases";
import { GetRobotsTxt } from "../../application/seo.use-cases";
import { InMemorySiteStatus } from "../../application/__tests__/fakes/in-memory-site-settings";
import { actorWith, owner, siteSettingsKit, socialOnly } from "../../application/__tests__/site-settings-test-kit";
import { createCheckAiCrawlerAccessHandler, createGetAiCrawlerCheckHandler, createSaveSettingsGroupHandler } from "../settings.routes";

const SITE = "http://localhost:3000";
const ACTORS = { owner, socialOnly, aiOnly: actorWith(["siteAi"], "u-ai") };

function routes() {
  const k = siteSettingsKit();
  const status = new InMemorySiteStatus();
  const resolver: ActorResolver = {
    async resolve(request: Request) {
      const name = request.headers.get("x-test-actor");
      if (name === "nobody") throw new UnauthenticatedError();
      return ACTORS[(name ?? "owner") as keyof typeof ACTORS];
    },
  };
  const r = () => resolver;
  const robots = new GetRobotsTxt(k.settings, new AiCrawlerPolicy(k.settings), { indexable: true }, SITE);
  const probe = { fetchAs: async () => ({ status: 200, cloudflareMitigated: false }) };
  return {
    k,
    robots,
    save: createSaveSettingsGroupHandler(() => k.save, r),
    check: createCheckAiCrawlerAccessHandler(() => new CheckAiCrawlerAccess(k.settings, robots, probe, status, k.clock, SITE), r),
    lastCheck: createGetAiCrawlerCheckHandler(() => new GetAiCrawlerCheck(status), r),
  };
}

const send = (method: string, path: string, body: unknown, actor = "owner") =>
  new Request(`${SITE}${path}`, { method, headers: { "x-test-actor": actor, Origin: SITE, "Content-Type": "application/json" }, body: JSON.stringify(body) });
const get = (path: string, actor = "owner") => new Request(`${SITE}${path}`, { headers: { "x-test-actor": actor } });
const key = { params: Promise.resolve({ key: "ai-crawlers" }) };

describe("AI crawler routes (spec 08 §5)", () => {
  it("keeps the contract and the domain value the same shape", () => {
    expectTypeOf<AiCrawlerSettings>().toEqualTypeOf<AiCrawlersValue>();
  });

  it("PUT /api/settings/ai-crawlers saves the policy and robots.txt follows; a bad rule is refused", async () => {
    const r = routes();
    const value = { ...AI_CRAWLERS_DEFAULTS, bots: { ...AI_CRAWLERS_DEFAULTS.bots, CCBot: true }, extraRules: [{ userAgent: "Bytespider", allow: false }] };
    expect((await r.save(send("PUT", "/api/settings/ai-crawlers", { value, version: 0 }, "aiOnly"), key)).status).toBe(200);
    const text = await r.robots.execute();
    expect(text).toContain("User-agent: CCBot\nAllow: /");
    expect(text).toContain("User-agent: Bytespider\nDisallow: /");

    const bad = await r.save(send("PUT", "/api/settings/ai-crawlers", { value: { ...value, extraRules: [{ userAgent: "*", allow: false }] }, version: 1 }, "aiOnly"), key);
    expect(bad.status).toBe(422);
    expect((await r.save(send("PUT", "/api/settings/ai-crawlers", { value, version: 1 }, "socialOnly"), key)).status).toBe(403);
  });

  it("POST /api/settings/ai-crawlers/check runs the check; GET gives the last one", async () => {
    const r = routes();
    expect((await (await r.lastCheck(get("/api/settings/ai-crawlers/check", "aiOnly"), undefined)).json()).data).toEqual({ checkedAt: null, results: [] });
    const checked = await r.check(send("POST", "/api/settings/ai-crawlers/check", {}, "aiOnly"), undefined);
    expect(checked.status).toBe(200);
    expect((await checked.json()).data.results.length).toBeGreaterThan(0);
    expect((await (await r.lastCheck(get("/api/settings/ai-crawlers/check", "aiOnly"), undefined)).json()).data.checkedAt).not.toBeNull();
  });

  it("refuses without siteAi, without a session, and from another origin", async () => {
    const r = routes();
    expect((await r.check(send("POST", "/api/settings/ai-crawlers/check", {}, "socialOnly"), undefined)).status).toBe(403);
    expect((await r.lastCheck(get("/api/settings/ai-crawlers/check", "nobody"), undefined)).status).toBe(401);
    const foreign = new Request(`${SITE}/api/settings/ai-crawlers/check`, { method: "POST", headers: { "x-test-actor": "aiOnly", Origin: "https://evil.example" } });
    expect((await r.check(foreign, undefined)).status).toBe(403);
  });
});
