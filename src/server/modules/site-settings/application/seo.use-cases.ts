import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { JobQueue } from "@/server/platform/job-queue/job-queue.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { titleTemplateForNext } from "@/shared/vocabulary/seo";
import { xHandleFromUrl, SOCIAL_NETWORKS } from "@/shared/vocabulary/social-accounts";
import { identityGroup } from "../domain/groups/identity";
import { seoGroup, type SeoValue } from "../domain/groups/seo";
import { socialGroup } from "../domain/groups/social";
import { buildLlmsTxt } from "../domain/machine-files/llms-txt";
import { buildRobotsTxt } from "../domain/machine-files/robots-txt";
import { sitemapUrls, type StaticSitemapEntry } from "../domain/machine-files/sitemap-index";
import { aboutProfilePage, homeStructuredData, journalistPerson, newsMediaOrganization, type PublisherFacts } from "../domain/machine-files/structured-data";
import type { SettingsRepository, SiteStatusStore } from "../domain/repositories";
import type { SettingsGroup, SettingsValue } from "../domain/settings-group";
import { normaliseValue } from "../domain/settings-value";
import { NO_PUBLISHED_PAGES, type PublishedPagesSource } from "./public.use-cases";
import type { CrawlerPolicy, IndexNowSubmitter, JournalistProfile, RecentArticleUrls, SearchConsole, SettingsMedia, SiteDeployment, SubmissionCode } from "./ports/site-settings-ports";

type Language = "ar" | "en";

async function readGroup<Value extends SettingsValue>(settings: SettingsRepository, group: SettingsGroup<Value>): Promise<Value> {
  return normaliseValue(group, (await settings.find(group.key))?.value);
}

/** Hidden when the deployment isn't production or the journalist hid the site (spec 08 §3.7). */
export function isSiteIndexable(deployment: SiteDeployment, seo: Pick<SeoValue, "hideFromSearch">): boolean {
  return deployment.indexable && !seo.hideFromSearch;
}

export type SeoDefaults = {
  language: Language;
  siteName: string;
  /** With `%s` where the page title goes, for Next.js. */
  titleTemplate: string;
  homeTitle: string;
  homeDescription: string;
  defaultDescription: string;
  shareImage: { url: string; width: number; height: number } | null;
  /** `@handle` for `twitter:site`. */
  xHandle: string | null;
  verification: { google: string | null; bing: string | null };
  indexable: boolean;
};

/**
 * What every page's metadata starts from (spec 08 §4, §8.3). Called inside `"use cache"` with the seo,
 * identity and social tags, so a page view never reads it from the database.
 */
export class GetSeoDefaults {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly media: SettingsMedia,
    private readonly deployment: SiteDeployment,
    private readonly siteUrl: string,
  ) {}

  async execute(input: { language: Language }): Promise<SeoDefaults> {
    const { language } = input;
    const [seo, identity, social] = await Promise.all([readGroup(this.settings, seoGroup), readGroup(this.settings, identityGroup), readGroup(this.settings, socialGroup)]);
    const image = seo.defaultShareImageMediaId ? (await this.media.previews([seo.defaultShareImageMediaId])).get(seo.defaultShareImageMediaId) : undefined;
    return {
      language,
      siteName: identity.siteName[language],
      titleTemplate: titleTemplateForNext(seo.titleTemplate[language]),
      homeTitle: seo.homeTitle[language],
      homeDescription: seo.homeDescription[language] || seo.defaultDescription[language],
      defaultDescription: seo.defaultDescription[language] || seo.homeDescription[language],
      shareImage: image ? { url: new URL(image.url, this.siteUrl).toString(), width: image.width, height: image.height } : null,
      xHandle: xHandleFromUrl(social.accounts.x.url),
      verification: { google: seo.verification.google || null, bing: seo.verification.bing || null },
      indexable: isSiteIndexable(this.deployment, seo),
    };
  }
}

export type PublisherProfile = {
  organization: Record<string, unknown>;
  person: Record<string, unknown>;
  /** The home page's WebSite + organisation + person graph. */
  home: Record<string, unknown>;
  /** The About page's ProfilePage with the person as its main entity. */
  aboutPage: Record<string, unknown>;
};

/**
 * `NewsMediaOrganization` and `Person` structured data (T-AI-02, spec 08 §4), with the editorial and
 * corrections policy pages once they are published; the person comes from the About settings.
 */
export class GetPublisherProfile {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly media: SettingsMedia,
    private readonly journalist: JournalistProfile,
    private readonly siteUrl: string,
    private readonly pages: PublishedPagesSource = NO_PUBLISHED_PAGES,
  ) {}

  async execute(input: { language: Language }): Promise<PublisherProfile> {
    const { language } = input;
    const [seo, identity, social, journalist, pages] = await Promise.all([
      readGroup(this.settings, seoGroup),
      readGroup(this.settings, identityGroup),
      readGroup(this.settings, socialGroup),
      this.journalist.facts(),
      this.pages.execute(),
    ]);
    const policyUrl = (kind: "editorial" | "corrections") => {
      const page = pages.find((candidate) => candidate.kind === kind);
      return page ? new URL(`/${language}/${page.slug}`, this.siteUrl).toString() : null;
    };
    const logoId = seo.publisherLogoMediaId ?? identity.logoMediaId;
    const logo = logoId ? (await this.media.previews([logoId])).get(logoId) : undefined;
    const sameAs = [...SOCIAL_NETWORKS.map((network) => social.accounts[network].url).filter((url) => url !== ""), ...seo.extraSameAs];
    const facts: PublisherFacts = {
      siteUrl: this.siteUrl,
      language,
      publisherName: seo.publisherName[language],
      siteName: identity.siteName[language],
      logo: logo ? { url: new URL(logo.url, this.siteUrl).toString(), width: logo.width, height: logo.height } : null,
      sameAs: [...new Set(sameAs)],
      editorialPolicyUrl: policyUrl("editorial"),
      correctionsPolicyUrl: policyUrl("corrections"),
      person: {
        name: journalist.name[language],
        jobTitle: journalist.jobTitle[language],
        description: journalist.shortBio[language],
        knowsAbout: journalist.specialities[language],
        aboutUrl: new URL(`/${language}/about`, this.siteUrl).toString(),
        image: journalist.photoUrl ? new URL(journalist.photoUrl, this.siteUrl).toString() : null,
      },
    };
    return {
      organization: { "@context": "https://schema.org", ...newsMediaOrganization(facts) },
      person: { "@context": "https://schema.org", ...journalistPerson(facts) },
      home: homeStructuredData({ ...facts, description: seo.homeDescription[language] || seo.defaultDescription[language] }),
      aboutPage: aboutProfilePage({ ...facts, pageName: journalist.name[language] }),
    };
  }
}

/** robots.txt from the deployment, the hide setting and the crawler policy (spec 08 §3.7). */
export class GetRobotsTxt {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly crawlers: CrawlerPolicy,
    private readonly deployment: SiteDeployment,
    private readonly siteUrl: string,
  ) {}

  async execute(): Promise<string> {
    const seo = await readGroup(this.settings, seoGroup);
    const indexable = isSiteIndexable(this.deployment, seo);
    return buildRobotsTxt({ indexable, crawlers: indexable ? await this.crawlers.rules() : [], sitemapUrl: new URL("/sitemap.xml", this.siteUrl).toString() });
  }
}

/** /llms.txt (T-AI-04): what the site is, who writes it, and where to read. */
export class GetLlmsTxt {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly journalist: JournalistProfile,
    private readonly siteUrl: string,
    private readonly pages: PublishedPagesSource = NO_PUBLISHED_PAGES,
  ) {}

  async execute(): Promise<string> {
    const [seo, identity, journalist, pages] = await Promise.all([readGroup(this.settings, seoGroup), readGroup(this.settings, identityGroup), this.journalist.facts(), this.pages.execute()]);
    const url = (path: string) => new URL(path, this.siteUrl).toString();
    const author = journalist.jobTitle.en ? `${journalist.name.en}, ${journalist.jobTitle.en}` : journalist.name.en;
    return buildLlmsTxt({
      siteName: identity.siteName.en,
      description: seo.homeDescription.en || seo.defaultDescription.en,
      author,
      statement: identity.opinionStatement.en,
      sections: [
        {
          heading: "Read",
          links: [
            { title: identity.siteName.ar, url: url("/ar"), note: "Home, in Arabic" },
            { title: identity.siteName.en, url: url("/en"), note: "Home, in English" },
            { title: "Story files", url: url("/en/files"), note: "Ongoing stories with their timelines" },
            { title: "Opinion", url: url("/en/opinion") },
          ],
        },
        ...(pages.length > 0
          ? [{ heading: "About this site", links: [...pages.map((page) => ({ title: page.title.en, url: url(`/en/${page.slug}`) })), { title: "Corrections log", url: url("/en/corrections") }] }]
          : []),
        {
          heading: "Feeds and sitemaps",
          links: [
            { title: "Arabic RSS", url: url("/ar/feed.xml") },
            { title: "English RSS", url: url("/en/feed.xml") },
            { title: "Sitemap", url: url("/sitemap.xml") },
          ],
        },
      ],
    });
  }
}

/** /sitemap.xml lists these (spec 08 §2.10). */
export class ListSitemapIndex {
  constructor(private readonly siteUrl: string) {}

  execute(): string[] {
    return sitemapUrls(this.siteUrl);
  }
}

/**
 * This module's pages in a language's sitemap: home, story files, opinion, About, the corrections log and
 * every published static page with its "Last updated".
 */
export class ListStaticSitemapEntries {
  constructor(private readonly pages: PublishedPagesSource = NO_PUBLISHED_PAGES) {}

  async execute(input: { language: Language }): Promise<StaticSitemapEntry[]> {
    const fixed = ["", "/files", "/opinion", "/about", "/corrections"].map((path) => ({ path: `/${input.language}${path}`, lastModified: null }));
    const pages = (await this.pages.execute()).map((page) => ({ path: `/${input.language}/${page.slug}`, lastModified: page.contentUpdatedAt }));
    return [...fixed, ...pages];
  }
}

const INDEXNOW_KEY = "indexnow_key";

/**
 * The IndexNow key (T-AI-05). Made on first use and kept in `site_status`; an `INDEXNOW_KEY` set before
 * spec 08 becomes the first value, so search engines keep the key they know.
 */
export class GetIndexNowKey {
  constructor(
    private readonly status: SiteStatusStore,
    private readonly newKey: () => string,
    private readonly earlierKey?: string,
  ) {}

  async execute(): Promise<string> {
    const stored = await this.status.get(INDEXNOW_KEY);
    if (typeof stored === "string" && stored !== "") return stored;
    const value = await this.status.putIfMissing(INDEXNOW_KEY, this.earlierKey ?? this.newKey());
    return String(value);
  }
}

export const SUBMIT_SITEMAPS_JOB = "submit-sitemaps";
const SITEMAP_SUBMISSION = "sitemap_submission";

export type SitemapSubmissionResult = { target: string; code: SubmissionCode };
export type SitemapSubmission = { submittedAt: string | null; results: SitemapSubmissionResult[] };

/** "Submit again" (spec 08 §2.11): queues the job and answers at once. */
export class SubmitSitemaps {
  constructor(
    private readonly jobs: JobQueue,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor): Promise<{ queuedAt: string }> {
    requirePermission(actor, "siteSeo");
    await this.jobs.enqueue(SUBMIT_SITEMAPS_JOB, { actorId: actor.id }, { retryLimit: 2, singletonKey: SUBMIT_SITEMAPS_JOB });
    return { queuedAt: this.clock.now().toISOString() };
  }
}

const INDEXNOW_BATCH = 10_000;
const RECENT_HOURS = 48;

/**
 * The `submit-sitemaps` job (spec 08 §7): every sitemap to Search Console (skipped until Google is
 * connected), and IndexNow for the home pages, the static pages and the last 48 hours of articles.
 * The result per target is kept for the SEO screen.
 */
export class RunSitemapSubmission {
  constructor(
    private readonly searchConsole: SearchConsole,
    private readonly indexNow: IndexNowSubmitter,
    private readonly indexNowKey: GetIndexNowKey,
    private readonly recent: RecentArticleUrls,
    private readonly staticEntries: ListStaticSitemapEntries,
    private readonly status: SiteStatusStore,
    private readonly clock: ClockPort,
    private readonly siteUrl: string,
  ) {}

  async execute(): Promise<SitemapSubmission> {
    const results: SitemapSubmissionResult[] = [];
    for (const sitemap of sitemapUrls(this.siteUrl)) results.push({ target: sitemap, code: await this.searchConsole.submitSitemap(sitemap) });
    const urls = [
      ...(await Promise.all((["ar", "en"] as const).map((language) => this.staticEntries.execute({ language })))).flat().map((entry) => new URL(entry.path, this.siteUrl).toString()),
      ...(await this.recent.list(RECENT_HOURS)),
    ];
    const key = await this.indexNowKey.execute();
    for (let start = 0; start < urls.length; start += INDEXNOW_BATCH) {
      results.push({ target: "indexnow", code: await this.indexNow.submit(key, urls.slice(start, start + INDEXNOW_BATCH)) });
    }
    const submission: SitemapSubmission = { submittedAt: this.clock.now().toISOString(), results };
    await this.status.put(SITEMAP_SUBMISSION, submission);
    // Failures are kept for the screen; a thrown error makes the queue retry.
    if (results.some((result) => result.code === "failed")) throw new Error("Some sitemap submissions failed");
    return submission;
  }
}

/** The last "Submit again" result, for the SEO screen. */
export class GetSitemapStatus {
  constructor(private readonly status: SiteStatusStore) {}

  async execute(actor: Actor): Promise<SitemapSubmission> {
    requirePermission(actor, "siteSeo");
    const stored = (await this.status.get(SITEMAP_SUBMISSION)) as SitemapSubmission | null;
    return stored ?? { submittedAt: null, results: [] };
  }
}

/** For proxy.ts: whether pages may be indexed, read with the default language (one query a minute). */
export class GetSiteIndexing {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly deployment: SiteDeployment,
  ) {}

  async execute(): Promise<boolean> {
    return isSiteIndexable(this.deployment, await readGroup(this.settings, seoGroup));
  }
}

