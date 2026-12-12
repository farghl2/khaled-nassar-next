import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import { RecordingJobQueue } from "@/server/platform/testing/fakes";
import type { SeoSettings } from "@/shared/contracts/site-settings.contract";
import { IDENTITY_DEFAULTS } from "../../domain/groups/identity";
import { SEO_DEFAULTS, type SeoValue } from "../../domain/groups/seo";
import { GetSitemapStatus, SubmitSitemaps } from "../../application/seo.use-cases";
import { InMemorySiteStatus } from "../../application/__tests__/fakes/in-memory-site-settings";
import { actorWith, owner, siteSettingsKit, socialOnly } from "../../application/__tests__/site-settings-test-kit";
import { createLlmsTxtHandler, createRobotsTxtHandler, createSitemapIndexHandler } from "../machine-files.routes";
import { createGetSitemapStatusHandler, createSaveSettingsGroupHandler, createSubmitSitemapsHandler } from "../settings.routes";

const SITE = "http://localhost:3000";
const ACTORS = { owner, socialOnly, seoOnly: actorWith(["siteSeo"], "u-seo") };

function routes() {
  const k = siteSettingsKit();
  const jobs = new RecordingJobQueue();
  const status = new InMemorySiteStatus();
  const resolver: ActorResolver = {
    async resolve(request: Request) {
      const name = request.headers.get("x-test-actor");
      if (name === "nobody") throw new UnauthenticatedError();
      return ACTORS[(name ?? "owner") as keyof typeof ACTORS];
    },
  };
  const r = () => resolver;
  return {
    k,
    jobs,
    status,
    save: createSaveSettingsGroupHandler(() => k.save, r),
    submit: createSubmitSitemapsHandler(() => new SubmitSitemaps(jobs, k.clock), r),
    sitemapStatus: createGetSitemapStatusHandler(() => new GetSitemapStatus(status), r),
  };
}

const send = (method: string, path: string, body: unknown, actor = "owner") =>
  new Request(`${SITE}${path}`, { method, headers: { "x-test-actor": actor, Origin: SITE, "Content-Type": "application/json" }, body: JSON.stringify(body) });
const get = (path: string, actor = "owner") => new Request(`${SITE}${path}`, { headers: { "x-test-actor": actor } });
const seoKey = { params: Promise.resolve({ key: "seo" }) };

describe("SEO routes (spec 08 §5)", () => {
  it("keeps the seo contract and the domain value the same shape", () => {
    expectTypeOf<SeoSettings>().toEqualTypeOf<SeoValue>();
  });

  it("PUT /api/settings/seo stores only the verification code, warns on counters, refuses a bad template and a wrong confirmation", async () => {
    const r = routes();
    const value = { ...SEO_DEFAULTS, verification: { google: '<meta name="google-site-verification" content="abc123" />', bing: "" }, homeTitle: { ar: "ع".repeat(65), en: "Home" } };
    const saved = await r.save(send("PUT", "/api/settings/seo", { value, version: 0 }, "seoOnly"), seoKey);
    expect(saved.status).toBe(200);
    const body = await saved.json();
    expect(body.data.value.verification.google).toBe("abc123");
    expect(body.meta.warnings).toContain("homeTitle.ar.long");

    const template = await r.save(send("PUT", "/api/settings/seo", { value: { ...SEO_DEFAULTS, titleTemplate: { ar: "بدون", en: "{title}" } }, version: 1 }, "seoOnly"), seoKey);
    expect((await template.json()).error.code).toBe("TITLE_TEMPLATE_INVALID");
    const hide = await r.save(send("PUT", "/api/settings/seo", { value: { ...SEO_DEFAULTS, hideFromSearch: true }, version: 1, confirmation: "nope" }, "seoOnly"), seoKey);
    expect((await hide.json()).error.code).toBe("CONFIRMATION_MISMATCH");
    const hidden = await r.save(send("PUT", "/api/settings/seo", { value: { ...SEO_DEFAULTS, hideFromSearch: true }, version: 1, confirmation: IDENTITY_DEFAULTS.siteName.en }, "seoOnly"), seoKey);
    expect(hidden.status).toBe(200);
  });

  it("PUT /api/settings/seo refuses a pasted script as a verification code and needs siteSeo", async () => {
    const r = routes();
    const bad = await r.save(send("PUT", "/api/settings/seo", { value: { ...SEO_DEFAULTS, verification: { google: "<script>x</script>", bing: "" } }, version: 0 }), seoKey);
    expect((await bad.json()).error.code).toBe("VALIDATION_FAILED");
    expect((await r.save(send("PUT", "/api/settings/seo", { value: SEO_DEFAULTS, version: 0 }, "socialOnly"), seoKey)).status).toBe(403);
  });

  it("POST /api/settings/seo/submit-sitemaps answers 202 and queues the job; 403 without siteSeo; 401 without a session", async () => {
    const r = routes();
    const queued = await r.submit(send("POST", "/api/settings/seo/submit-sitemaps", {}, "seoOnly"), undefined);
    expect(queued.status).toBe(202);
    expect((await queued.json()).data).toEqual({ queuedAt: "2026-12-12T10:00:00.000Z" });
    expect(r.jobs.jobs).toHaveLength(1);
    expect((await r.submit(send("POST", "/api/settings/seo/submit-sitemaps", {}, "socialOnly"), undefined)).status).toBe(403);
    expect((await r.submit(send("POST", "/api/settings/seo/submit-sitemaps", {}, "nobody"), undefined)).status).toBe(401);
  });

  it("GET /api/settings/seo/sitemap-status gives the last result", async () => {
    const r = routes();
    await r.status.put("sitemap_submission", { submittedAt: "2026-12-12T09:00:00.000Z", results: [{ target: "indexnow", code: "ok" }] });
    expect((await (await r.sitemapStatus(get("/api/settings/seo/sitemap-status", "seoOnly"), undefined)).json()).data.results).toEqual([{ target: "indexnow", code: "ok" }]);
    expect((await r.sitemapStatus(get("/api/settings/seo/sitemap-status", "socialOnly"), undefined)).status).toBe(403);
  });

  it("serves robots.txt, llms.txt and the sitemap index as text and XML", async () => {
    const robots = await createRobotsTxtHandler(async () => "User-agent: *\nDisallow: /\n")(new Request(`${SITE}/robots.txt`));
    expect(robots.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(await robots.text()).toBe("User-agent: *\nDisallow: /\n");
    expect((await createLlmsTxtHandler(async () => "# Site\n")(new Request(`${SITE}/llms.txt`))).status).toBe(200);
    expect((await createSitemapIndexHandler(async () => "<sitemapindex/>")(new Request(`${SITE}/sitemap.xml`))).headers.get("content-type")).toBe("application/xml; charset=utf-8");
  });
});
