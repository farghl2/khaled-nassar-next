import { z } from "zod";
import { isHexColour } from "@/shared/vocabulary/brand-colour";
import { HOME_BLOCKS, MENU_BUILTINS, MENU_MAX_ITEMS } from "@/shared/vocabulary/site-navigation";
import { isHttpsUrl, SOCIAL_NETWORKS, socialUrl, type SocialNetwork } from "@/shared/vocabulary/social-accounts";
import { EXTRA_SAME_AS_MAX, verificationCodeFrom } from "@/shared/vocabulary/seo";
import { ABOUT_LIMITS, ABOUT_SECTIONS, isAllowedVideoHost } from "@/shared/vocabulary/about-page";
import { GOOGLE_CONNECTION_STATES, MEASUREMENT_ID, PROPERTY_ID, SEARCH_CONSOLE_SITE } from "@/shared/vocabulary/google-connection";
import { AI_CRAWLER_LIMITS, AI_CRAWLER_NAMES, CRAWLER_CHECK_RESULTS, REFERRER_DOMAIN, USER_AGENT_TOKEN, type AiCrawlerName } from "@/shared/vocabulary/ai-crawlers";

/**
 * Site settings API (spec 08 §5). One value schema per group, reused by the settings forms. The shape is
 * checked here; business rules (contrast, placeholders, references) are checked again by the domain.
 */

const bilingual = (max: number, min = 1) => z.object({ ar: z.string().trim().min(min).max(max), en: z.string().trim().min(min).max(max) });
const optionalBilingual = (max: number) => bilingual(max, 0);

export const identityValueContract = z
  .object({
    siteName: bilingual(60),
    headerName: bilingual(24),
    headerSecondLine: optionalBilingual(30),
    letterMark: z.object({ ar: z.string().trim().min(1).max(3), en: z.string().trim().min(1).max(3) }),
    logoMediaId: z.uuid().nullable(),
    brandColour: z
      .string()
      .refine(isHexColour, "Use #RRGGBB")
      .transform((colour) => colour.toLowerCase()),
    defaultTheme: z.enum(["light", "dark", "system"]),
    defaultLanguage: z.enum(["ar", "en"]),
    opinionStatement: bilingual(120),
    copyrightLine: bilingual(120),
  })
  .meta({ id: "IdentitySettings" });

export type IdentitySettings = z.infer<typeof identityValueContract>;

/** Empty strings: the item's own words aren't changed. */
const menuLabel = z.object({ ar: z.string().trim().max(40), en: z.string().trim().max(40) });
const menuItemBase = { id: z.string().min(1).max(40), label: menuLabel, visible: z.boolean() };

export const menuItemContract = z.discriminatedUnion("kind", [
  z.object({ ...menuItemBase, kind: z.literal("builtin"), key: z.enum(MENU_BUILTINS) }),
  z.object({ ...menuItemBase, kind: z.literal("page"), pageId: z.uuid() }),
  z.object({ ...menuItemBase, kind: z.literal("section"), sectionId: z.uuid() }),
  z.object({ ...menuItemBase, kind: z.literal("link"), url: z.string().trim().max(500).refine(isHttpsUrl, "Use an https:// link") }),
]);

export const menuValueContract = z.object({ items: z.array(menuItemContract).max(MENU_MAX_ITEMS) }).meta({ id: "MenuSettings" });
export type MenuSettings = z.infer<typeof menuValueContract>;
export type MenuItemDto = z.infer<typeof menuItemContract>;

export const homeValueContract = z
  .object({ blocks: z.array(z.object({ key: z.enum(HOME_BLOCKS), visible: z.boolean() })).max(HOME_BLOCKS.length) })
  .meta({ id: "HomeSettings" });
export type HomeSettings = z.infer<typeof homeValueContract>;

/** A typed handle or link becomes the account's link ("" = no account), as the form shows it. */
const socialAccount = (network: SocialNetwork) =>
  z.object({
    url: z
      .string()
      .max(300)
      .transform((input, context) => {
        const url = socialUrl(network, input);
        if (url === null) {
          context.addIssue({ code: "custom", message: "Use a handle or an https:// link" });
          return z.NEVER;
        }
        return url;
      }),
    visible: z.boolean(),
  });

const channelLink = z
  .string()
  .trim()
  .max(300)
  .refine((link) => link === "" || isHttpsUrl(link), "Use an https:// link");

export const socialValueContract = z
  .object({
    accounts: z.object(Object.fromEntries(SOCIAL_NETWORKS.map((network) => [network, socialAccount(network)])) as Record<SocialNetwork, ReturnType<typeof socialAccount>>),
    whatsappChannel: z.object({ ar: channelLink, en: channelLink }),
    whatsappTemplate: z.string().trim().min(1).max(1000),
  })
  .meta({ id: "SocialSettings" });
export type SocialSettings = z.infer<typeof socialValueContract>;

/** The code, the whole `<meta>` tag or `google-site-verification=…`; only the code is stored (§3.1). */
const verificationCode = z
  .string()
  .max(400)
  .transform((input, context) => {
    const code = verificationCodeFrom(input);
    if (code === null) {
      context.addIssue({ code: "custom", message: "Paste the code or the whole <meta> tag" });
      return z.NEVER;
    }
    return code;
  });

/** Counters (home title over 60…) are warnings from the server, so the limits here are generous. */
export const seoValueContract = z
  .object({
    titleTemplate: bilingual(120),
    homeTitle: bilingual(120),
    homeDescription: optionalBilingual(320),
    defaultDescription: optionalBilingual(320),
    defaultShareImageMediaId: z.uuid().nullable(),
    publisherName: bilingual(120),
    publisherLogoMediaId: z.uuid().nullable(),
    extraSameAs: z.array(z.string().trim().max(500).refine(isHttpsUrl, "Use an https:// link")).max(EXTRA_SAME_AS_MAX),
    verification: z.object({ google: verificationCode, bing: verificationCode }),
    hideFromSearch: z.boolean(),
  })
  .meta({ id: "SeoSettings" });
export type SeoSettings = z.infer<typeof seoValueContract>;

/** Links in the long bio: https, mailto or a path on this site (spec 08 §3.3, the page allow-list). */
export const isBioLink = (link: string) => /^(https:\/\/|mailto:)/i.test(link) || (link.startsWith("/") && !link.startsWith("//"));

/** The long bio allows paragraphs with bold, italic and links only (spec 08 §2.9). */
const bioParagraph = z.object({
  type: z.literal("paragraph"),
  content: z
    .array(
      z.object({
        text: z.string().max(ABOUT_LIMITS.longBio),
        marks: z.array(z.enum(["bold", "italic"])).max(2).optional(),
        link: z.string().max(2_000).refine(isBioLink, "Use an https:// or mailto: link, or a path on this site").optional(),
      }),
    )
    .max(200),
});
const bioText = z
  .array(bioParagraph)
  .max(100)
  .refine((paragraphs) => paragraphs.flatMap((paragraph) => paragraph.content.map((run) => run.text.length)).reduce((sum, length) => sum + length, 0) <= ABOUT_LIMITS.longBio, "The bio is too long");

const year = z.number().int().min(1900).max(2200);
const specialities = z.array(z.string().trim().min(1).max(ABOUT_LIMITS.speciality)).max(ABOUT_LIMITS.specialities);
const articleIds = z.array(z.uuid()).max(ABOUT_LIMITS.selectedArticles);

export const aboutValueContract = z
  .object({
    photoMediaId: z.uuid().nullable(),
    photoFocus: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
    photoAlt: optionalBilingual(ABOUT_LIMITS.photoAlt),
    name: bilingual(ABOUT_LIMITS.name),
    title: bilingual(ABOUT_LIMITS.title),
    shortBio: optionalBilingual(ABOUT_LIMITS.shortBio),
    longBio: z.object({ ar: bioText, en: bioText }),
    specialities: z.object({ ar: specialities, en: specialities }),
    experience: z
      .array(z.object({ role: bilingual(80), organisation: bilingual(80), fromYear: year, toYear: year.nullable() }))
      .max(ABOUT_LIMITS.experience),
    awards: z.array(z.object({ name: bilingual(120), year })).max(ABOUT_LIMITS.awards),
    hiddenSocials: z.array(z.enum(SOCIAL_NETWORKS)).max(SOCIAL_NETWORKS.length),
    introVideoUrl: z
      .string()
      .trim()
      .max(500)
      .refine((link) => link === "" || isAllowedVideoHost(link), "Use a YouTube or Vimeo link"),
    selectedArticles: z.object({ ar: articleIds, en: articleIds }),
    sections: z.array(z.object({ key: z.enum(ABOUT_SECTIONS), visible: z.boolean() })).max(ABOUT_SECTIONS.length),
  })
  .meta({ id: "AboutSettings" });
export type AboutSettings = z.infer<typeof aboutValueContract>;
export type AboutBioParagraph = z.infer<typeof bioParagraph>;

/** The AI crawler policy (A-SET-03, spec 08 §3.1): a switch per catalog bot, extra rules, AI assistant sites. */
export const aiCrawlersValueContract = z
  .object({
    bots: z.object(Object.fromEntries(AI_CRAWLER_NAMES.map((name) => [name, z.boolean()])) as Record<AiCrawlerName, z.ZodBoolean>),
    extraRules: z
      .array(
        z.object({
          userAgent: z.string().trim().regex(USER_AGENT_TOKEN, "Use the crawler's user agent token, e.g. Bytespider"),
          allow: z.boolean(),
        }),
      )
      .max(AI_CRAWLER_LIMITS.extraRules)
      .refine((rules) => new Set(rules.map((rule) => rule.userAgent.toLowerCase())).size === rules.length, "Each crawler once")
      .refine(
        (rules) => rules.every((rule) => !AI_CRAWLER_NAMES.some((name) => name.toLowerCase() === rule.userAgent.toLowerCase()) && rule.userAgent.toLowerCase() !== "googlebot"),
        "This crawler has its own switch above",
      ),
    /** Domains of AI assistants, e.g. chatgpt.com; spec 11 counts visits referred by them. */
    aiAssistantReferrers: z
      .array(z.string().trim().toLowerCase().regex(REFERRER_DOMAIN, "Use a domain such as chatgpt.com"))
      .max(AI_CRAWLER_LIMITS.referrers),
  })
  .meta({ id: "AiCrawlerSettings" });
export type AiCrawlerSettings = z.infer<typeof aiCrawlersValueContract>;

const optionalId = (pattern: RegExp, message: string) => z.union([z.literal(""), z.string().trim().regex(pattern, message)]);

/** The Google ids (A-SET-02, spec 08 §2.14). The service account key is never here: it lives in site_secret. */
export const integrationsValueContract = z
  .object({
    measurementId: optionalId(MEASUREMENT_ID, "A Measurement ID looks like G-ABC123XYZ"),
    propertyId: optionalId(PROPERTY_ID, "A Property ID is digits only, e.g. 412345678"),
    searchConsoleSite: optionalId(SEARCH_CONSOLE_SITE, "Use sc-domain:example.com or https://example.com/"),
  })
  .meta({ id: "IntegrationSettings" });
export type IntegrationSettings = z.infer<typeof integrationsValueContract>;

/** "HH:mm", 24-hour clock. */
export const BRIEF_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The daily brief's usual time, Kuwait time (spec 06 §2.11). Each brief can still pick another time. */
export const briefSettingsValueContract = z
  .object({ usualTime: z.string().trim().regex(BRIEF_TIME_PATTERN, "Use HH:mm, e.g. 07:00") })
  .meta({ id: "BriefSettings" });
export type BriefSettingsDto = z.infer<typeof briefSettingsValueContract>;

/** Every group's value schema by key. Adding a group adds one entry here (spec 08 §3.1). */
export const settingsValueContracts = {
  identity: identityValueContract,
  menu: menuValueContract,
  home: homeValueContract,
  social: socialValueContract,
  seo: seoValueContract,
  about: aboutValueContract,
  ai_crawlers: aiCrawlersValueContract,
  integrations: integrationsValueContract,
  brief: briefSettingsValueContract,
} as const;

export type SettingsGroupKey = keyof typeof settingsValueContracts;

/** Kebab-case in URLs (`ai-crawlers`), snake_case as stored (`ai_crawlers`). */
export const settingsKeyFromPath = (segment: string) => segment.replace(/-/g, "_");

export const saveSettingsRequestContract = z
  .object({
    value: z.unknown(),
    /** The version loaded; 0 for a group never saved. */
    version: z.number().int().min(0),
    /** Typed site name, needed only to hide the site from search (F-J32). */
    confirmation: z.string().max(200).optional(),
  })
  .meta({ id: "SaveSettingsRequest" });

const person = z.object({ id: z.uuid(), name: z.string() });
const mediaPreview = z.object({ url: z.string(), width: z.number().int(), height: z.number().int() });
const articleLabel = z.object({ title: z.object({ ar: z.string().nullable(), en: z.string().nullable() }), publishedIn: z.array(z.enum(["ar", "en"])) });

export const settingsGroupResponseContract = z
  .object({
    key: z.string(),
    value: z.union([identityValueContract, menuValueContract, homeValueContract, socialValueContract, seoValueContract, aboutValueContract, aiCrawlersValueContract, integrationsValueContract, briefSettingsValueContract]),
    version: z.number().int(),
    updatedAt: z.iso.datetime().nullable(),
    updatedBy: person.nullable(),
    media: z.record(z.string(), mediaPreview),
    /** Titles of the articles the value points to (About's selected articles), by id. */
    articles: z.record(z.string(), articleLabel).optional(),
    warnings: z.array(z.string()),
  })
  .meta({ id: "SettingsGroup" });

export const restoreSettingsResponseContract = settingsGroupResponseContract.extend({ alreadyLikeThis: z.boolean() }).meta({ id: "RestoredSettingsGroup" });

export const settingsGroupSummaryContract = z
  .object({ key: z.string(), summary: z.record(z.string(), z.unknown()), updatedAt: z.iso.datetime().nullable(), updatedBy: person.nullable() })
  .meta({ id: "SettingsGroupSummary" });

export const listSettingsHistoryQueryContract = z.object({
  key: z
    .string()
    .max(40)
    .transform(settingsKeyFromPath)
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(30),
});

export const settingsHistoryEntryContract = z
  .object({
    id: z.uuid(),
    settingKey: z.string(),
    changedPaths: z.array(z.string()),
    label: z.string(),
    version: z.number().int(),
    restoredFromId: z.uuid().nullable(),
    changedBy: person,
    createdAt: z.iso.datetime(),
    /** "Pages" entries (settingKey "pages"): restore through POST /api/pages/{pageId}/revisions/{revisionId}/restore. */
    page: z
      .object({ pageId: z.uuid(), revisionId: z.uuid(), action: z.enum(["published", "unpublished", "restored"]), title: z.string() })
      .optional(),
  })
  .meta({ id: "SettingsHistoryEntry" });

export const settingsHistoryEntryDetailContract = settingsHistoryEntryContract
  .extend({ before: z.record(z.string(), z.unknown()), after: z.record(z.string(), z.unknown()) })
  .meta({ id: "SettingsHistoryEntryDetail" });

export const siteStatusContract = z
  .object({
    hiddenFromSearch: z.boolean(),
    reason: z.enum(["setting", "not_production"]).nullable(),
    googleConnection: z.enum(GOOGLE_CONNECTION_STATES),
  })
  .meta({ id: "SiteStatus" });

/** Value of each group, by key. */
export type SettingsValues = { [Key in SettingsGroupKey]: z.infer<(typeof settingsValueContracts)[Key]> };

export type MediaPreviewDto = z.infer<typeof mediaPreview>;
export type SettingsArticleLabelDto = z.infer<typeof articleLabel>;
export type SettingsGroupDto<Key extends SettingsGroupKey = SettingsGroupKey> = Omit<z.infer<typeof settingsGroupResponseContract>, "value" | "key"> & {
  key: Key;
  value: SettingsValues[Key];
};
export type RestoredSettingsGroupDto = SettingsGroupDto & { alreadyLikeThis: boolean };
export type SettingsGroupSummaryDto = z.infer<typeof settingsGroupSummaryContract>;
export type SettingsHistoryQueryDto = { key?: string; page?: number; pageSize?: number };
export type SettingsHistoryEntryDto = z.infer<typeof settingsHistoryEntryContract>;
export type SettingsHistoryEntryDetailDto = z.infer<typeof settingsHistoryEntryDetailContract>;
export type SiteStatusDto = z.infer<typeof siteStatusContract>;
export type SaveSettingsRequestDto<Key extends SettingsGroupKey = SettingsGroupKey> = { value: SettingsValues[Key]; version: number; confirmation?: string };

export const leadStoryContract = z
  .object({ language: z.enum(["ar", "en"]), articleId: z.uuid(), title: z.string().nullable(), pinnedUntil: z.iso.datetime().nullable() })
  .meta({ id: "LeadStory" });
export type LeadStoryDto = z.infer<typeof leadStoryContract>;

export const sitemapSubmissionContract = z
  .object({
    submittedAt: z.iso.datetime().nullable(),
    /** One per sitemap sent to Search Console, then one per IndexNow batch (`target: "indexnow"`). */
    results: z.array(z.object({ target: z.string(), code: z.enum(["ok", "not_connected", "no_permission", "failed"]) })),
  })
  .meta({ id: "SitemapSubmission" });
export type SitemapSubmissionDto = z.infer<typeof sitemapSubmissionContract>;

export const sitemapsQueuedContract = z.object({ queuedAt: z.iso.datetime() }).meta({ id: "SitemapsQueued" });

export const aiCrawlerCheckContract = z
  .object({
    /** null before the first check. */
    checkedAt: z.iso.datetime().nullable(),
    results: z.array(z.object({ userAgent: z.string(), result: z.enum(CRAWLER_CHECK_RESULTS), status: z.number().int().nullable() })),
  })
  .meta({ id: "AiCrawlerCheck" });
export type AiCrawlerCheckDto = z.infer<typeof aiCrawlerCheckContract>;
