import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { RecordingJobQueue } from "@/server/platform/testing/fakes";
import { IDENTITY_DEFAULTS } from "../../domain/groups/identity";
import { SEO_DEFAULTS, type SeoValue } from "../../domain/groups/seo";
import { SOCIAL_DEFAULTS } from "../../domain/groups/social";
import { JOURNALIST_DEFAULTS } from "../../domain/journalist-defaults";
import { ConfirmationMismatchError, TitleTemplateInvalidError } from "../../domain/site-settings-errors";
import type { IndexNowSubmitter, JournalistProfile, SearchConsole, SubmissionCode } from "../ports/site-settings-ports";
import { GetSiteStatus } from "../site-status.use-case";
import {
  GetIndexNowKey,
  GetLlmsTxt,
  GetPublisherProfile,
  GetRobotsTxt,
  GetSeoDefaults,
  GetSitemapStatus,
  ListStaticSitemapEntries,
  RunSitemapSubmission,
  SUBMIT_SITEMAPS_JOB,
  SubmitSitemaps,
} from "../seo.use-cases";
import { InMemorySiteStatus } from "./fakes/in-memory-site-settings";
import { actorWith, owner, siteSettingsKit, socialOnly } from "./site-settings-test-kit";

const SITE = "https://example.com";
const SHARE = "01950000-0000-7000-8000-0000000000a1";
const journalist: JournalistProfile = { facts: async () => ({ ...JOURNALIST_DEFAULTS, photoUrl: null }) };
const seoOnly = actorWith(["siteSeo"], "u-seo");

async function savedSeo(change: Partial<SeoValue>, confirmation?: string) {
  const k = siteSettingsKit();
  k.media.ready(SHARE);
  await k.save.execute(owner, { key: "seo", value: { ...SEO_DEFAULTS, ...change }, version: 0, ...(confirmation ? { confirmation } : {}) });
  return k;
}

describe("saving the seo group", () => {
  it("returns counter warnings without blocking the save", async () => {
    const k = siteSettingsKit();
    const view = await k.save.execute(owner, { key: "seo", value: { ...SEO_DEFAULTS, homeTitle: { ar: "ع".repeat(70), en: "Home" } }, version: 0 });
    expect(view.warnings).toContain("homeTitle.ar.long");
    expect(k.settings.rows.get("seo")?.version).toBe(1);
  });

  it("refuses a template without {title} and writes nothing", async () => {
    const k = siteSettingsKit();
    await expect(k.save.execute(owner, { key: "seo", value: { ...SEO_DEFAULTS, titleTemplate: { ar: "الموقع", en: "{title}" } }, version: 0 })).rejects.toBeInstanceOf(TitleTemplateInvalidError);
    expect(k.changes.entries).toHaveLength(0);
  });

  it("hides the site only with the saved site name typed, and refreshes settings:seo", async () => {
    const k = siteSettingsKit();
    const hidden = { ...SEO_DEFAULTS, hideFromSearch: true };
    await expect(k.save.execute(owner, { key: "seo", value: hidden, version: 0, confirmation: "Khaled" })).rejects.toBeInstanceOf(ConfirmationMismatchError);
    await k.save.execute(owner, { key: "identity", value: { ...IDENTITY_DEFAULTS, siteName: { ar: "موقعي", en: "My site" } }, version: 0 });
    await k.save.execute(owner, { key: "seo", value: hidden, version: 0, confirmation: "My site" });
    expect(k.revalidator.tags.at(-1)).toBe("settings:seo");
  });

  it("records the share image as used", async () => {
    const k = await savedSeo({ defaultShareImageMediaId: SHARE });
    expect(k.media.usage).toContainEqual({ ownerId: "00000000-0000-4000-8000-5e7700000005", role: "share_image", mediaIds: [SHARE] });
  });

  it("needs siteSeo", async () => {
    const k = siteSettingsKit();
    await expect(k.save.execute(socialOnly, { key: "seo", value: SEO_DEFAULTS, version: 0 })).rejects.toBeInstanceOf(PermissionDeniedError);
  });
});

describe("public SEO reads", () => {
  it("gives the defaults for a language with the template in Next.js form", async () => {
    const k = await savedSeo({ defaultShareImageMediaId: SHARE, verification: { google: "g-code", bing: "" } });
    const defaults = await new GetSeoDefaults(k.settings, k.media, { indexable: true }, SITE).execute({ language: "en" });
    expect(defaults).toMatchObject({
      siteName: IDENTITY_DEFAULTS.siteName.en,
      titleTemplate: "%s · Latest News with Khaled Nassar",
      homeTitle: SEO_DEFAULTS.homeTitle.en,
      shareImage: { url: `https://media.test/${SHARE}.webp`, width: 800, height: 800 },
      verification: { google: "g-code", bing: null },
      indexable: true,
    });
  });

  it("is not indexable on a preview or when hidden", async () => {
    const k = siteSettingsKit();
    expect((await new GetSeoDefaults(k.settings, k.media, { indexable: false }, SITE).execute({ language: "ar" })).indexable).toBe(false);
    await k.save.execute(owner, { key: "seo", value: { ...SEO_DEFAULTS, hideFromSearch: true }, version: 0, confirmation: IDENTITY_DEFAULTS.siteName.ar });
    expect((await new GetSeoDefaults(k.settings, k.media, { indexable: true }, SITE).execute({ language: "ar" })).indexable).toBe(false);
    expect(await new GetSiteStatus({ indexable: true }, k.settings).execute(owner)).toMatchObject({ hiddenFromSearch: true, reason: "setting" });
  });

  it("builds the publisher with social accounts and extra links as sameAs", async () => {
    const k = siteSettingsKit();
    await k.save.execute(owner, { key: "social", value: { ...SOCIAL_DEFAULTS, accounts: { ...SOCIAL_DEFAULTS.accounts, x: { url: "https://x.com/kn", visible: false } } }, version: 0 });
    await k.save.execute(owner, { key: "seo", value: { ...SEO_DEFAULTS, extraSameAs: ["https://www.wikidata.org/wiki/Q1", "https://x.com/kn"] }, version: 0 });
    const profile = await new GetPublisherProfile(k.settings, k.media, journalist, SITE).execute({ language: "ar" });
    expect(profile.organization).toMatchObject({ "@type": "NewsMediaOrganization", name: SEO_DEFAULTS.publisherName.ar, sameAs: ["https://x.com/kn", "https://www.wikidata.org/wiki/Q1"] });
    expect(profile.person).toMatchObject({ "@type": "Person", name: "خالد نصار", url: `${SITE}/ar/about` });
    expect(profile.organization).not.toHaveProperty("publishingPrinciples");
  });

  it("links the published editorial and corrections policies (T-AI-02)", async () => {
    const k = siteSettingsKit();
    const pages = { execute: async () => [{ id: "p1", kind: "editorial" as const, slug: "editorial-policy", title: { ar: "", en: "" }, contentUpdatedAt: null }, { id: "p2", kind: "corrections" as const, slug: "corrections-policy", title: { ar: "", en: "" }, contentUpdatedAt: null }] };
    const profile = await new GetPublisherProfile(k.settings, k.media, journalist, SITE, pages).execute({ language: "en" });
    expect(profile.organization).toMatchObject({ publishingPrinciples: `${SITE}/en/editorial-policy`, ethicsPolicy: `${SITE}/en/editorial-policy`, correctionsPolicy: `${SITE}/en/corrections-policy` });
    const llms = await new GetLlmsTxt(k.settings, journalist, SITE, pages).execute();
    expect(llms).toContain(`(${SITE}/en/editorial-policy)`);
    expect(llms).toContain(`- [Corrections log](${SITE}/en/corrections)`);
  });

  it("writes robots.txt from the policy, or disallows all when hidden", async () => {
    const k = siteSettingsKit();
    const policy = { rules: async () => [{ userAgent: "GPTBot", allow: false }] };
    const robots = await new GetRobotsTxt(k.settings, policy, { indexable: true }, SITE).execute();
    expect(robots).toContain("User-agent: GPTBot\nDisallow: /");
    expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    expect(await new GetRobotsTxt(k.settings, policy, { indexable: false }, SITE).execute()).toBe("User-agent: *\nDisallow: /\n");
  });

  it("writes llms.txt with the English name and links", async () => {
    const k = siteSettingsKit();
    const text = await new GetLlmsTxt(k.settings, journalist, SITE).execute();
    expect(text.startsWith(`# ${IDENTITY_DEFAULTS.siteName.en}\n`)).toBe(true);
    expect(text).toContain(`- [Sitemap](${SITE}/sitemap.xml)`);
  });
});

describe("IndexNow key", () => {
  it("is made once and kept", async () => {
    const status = new InMemorySiteStatus();
    let made = 0;
    const key = new GetIndexNowKey(status, () => `key-${++made}`);
    expect(await key.execute()).toBe("key-1");
    expect(await key.execute()).toBe("key-1");
  });

  it("starts from a key set before spec 08", async () => {
    expect(await new GetIndexNowKey(new InMemorySiteStatus(), () => "new", "old-env-key").execute()).toBe("old-env-key");
  });
});

describe("submitting sitemaps (spec 08 §2.11, §7)", () => {
  function submission(codes: { console?: SubmissionCode; indexNow?: SubmissionCode } = {}) {
    const status = new InMemorySiteStatus();
    const consoleCalls: string[] = [];
    const indexNowCalls: { key: string; urls: readonly string[] }[] = [];
    const searchConsole: SearchConsole = { submitSitemap: async (url) => (consoleCalls.push(url), codes.console ?? "not_connected") };
    const indexNow: IndexNowSubmitter = { submit: async (key, urls) => (indexNowCalls.push({ key, urls }), codes.indexNow ?? "ok") };
    const k = siteSettingsKit();
    const run = new RunSitemapSubmission(searchConsole, indexNow, new GetIndexNowKey(status, () => "k1"), { list: async () => [`${SITE}/ar/articles/new`] }, new ListStaticSitemapEntries({ execute: async () => [{ id: "p1", kind: "privacy", slug: "privacy", title: { ar: "الخصوصية", en: "Privacy" }, contentUpdatedAt: null }] }), status, k.clock, SITE);
    return { run, status, consoleCalls, indexNowCalls, k };
  }

  it("queues the job and answers at once (siteSeo only)", async () => {
    const jobs = new RecordingJobQueue();
    const k = siteSettingsKit();
    expect(await new SubmitSitemaps(jobs, k.clock).execute(seoOnly)).toEqual({ queuedAt: "2026-12-12T10:00:00.000Z" });
    expect(jobs.jobs[0]?.name).toBe(SUBMIT_SITEMAPS_JOB);
    await expect(new SubmitSitemaps(jobs, k.clock).execute(socialOnly)).rejects.toBeInstanceOf(PermissionDeniedError);
  });

  it("sends the four sitemaps to Search Console and the home, static and recent URLs to IndexNow, and keeps the result", async () => {
    const s = submission();
    const result = await s.run.execute();
    expect(s.consoleCalls).toHaveLength(4);
    expect(s.indexNowCalls).toEqual([{ key: "k1", urls: [
      ...["ar", "en"].flatMap((language) => ["", "/files", "/opinion", "/about", "/corrections", "/privacy"].map((path) => `${SITE}/${language}${path}`)),
      `${SITE}/ar/articles/new`,
    ] }]);
    expect(result.results.filter((entry) => entry.code === "not_connected")).toHaveLength(4);
    expect(await new GetSitemapStatus(s.status).execute(seoOnly)).toEqual(result);
  });

  it("keeps a failure for the screen and throws so the queue retries", async () => {
    const s = submission({ indexNow: "failed" });
    await expect(s.run.execute()).rejects.toThrow();
    expect(((await s.status.get("sitemap_submission")) as { results: { code: string }[] }).results.at(-1)?.code).toBe("failed");
  });

  it("shows nothing before the first submission", async () => {
    expect(await new GetSitemapStatus(new InMemorySiteStatus()).execute(seoOnly)).toEqual({ submittedAt: null, results: [] });
  });
});
