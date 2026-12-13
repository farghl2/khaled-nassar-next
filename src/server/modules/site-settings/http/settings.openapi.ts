import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import {
  aiCrawlerCheckContract,
  aiCrawlersValueContract,
  aboutValueContract,
  integrationsValueContract,
  briefSettingsValueContract,
  homeValueContract,
  identityValueContract,
  leadStoryContract,
  listSettingsHistoryQueryContract,
  menuValueContract,
  socialValueContract,
  seoValueContract,
  restoreSettingsResponseContract,
  settingsGroupResponseContract,
  settingsGroupSummaryContract,
  settingsHistoryEntryContract,
  settingsHistoryEntryDetailContract,
  siteStatusContract,
  sitemapSubmissionContract,
  sitemapsQueuedContract,
} from "@/shared/contracts/site-settings.contract";

const error = (description: string) => ({ description });
const json = <T extends z.ZodType>(schema: T, description: string) => ({ description, content: { "application/json": { schema } } });
const AUTH = { 401: error("UNAUTHENTICATED"), 403: error("PERMISSION_DENIED or BAD_ORIGIN") };
const tags = ["site-settings"];
const keyParams = z.object({ key: z.string().meta({ description: "Group key in kebab-case, e.g. identity, ai-crawlers" }) });
const entryParams = z.object({ id: z.uuid() });

openApiRegistry.registerPath({
  method: "get",
  path: "/api/settings",
  summary: "Settings hub: the groups the actor may edit, with summaries (any Site permission)",
  tags,
  responses: { 200: json(z.array(settingsGroupSummaryContract), "Groups; empty without Site permissions"), ...AUTH },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/settings/{key}",
  summary: "One settings group, the code default until its first save (the group's permission)",
  tags,
  request: { params: keyParams },
  responses: { 200: json(settingsGroupResponseContract, "Group with version"), ...AUTH, 404: error("SETTINGS_GROUP_NOT_FOUND") },
});

openApiRegistry.registerPath({
  method: "put",
  path: "/api/settings/{key}",
  summary: "Save a whole settings group from the version it was loaded at (the group's permission)",
  tags,
  request: {
    params: keyParams,
    body: {
      content: {
        "application/json": {
          schema: z.object({ value: z.union([identityValueContract, menuValueContract, homeValueContract, socialValueContract, seoValueContract, aboutValueContract, aiCrawlersValueContract, integrationsValueContract, briefSettingsValueContract]), version: z.number().int().min(0), confirmation: z.string().optional() }),
        },
      },
    },
  },
  responses: {
    200: json(settingsGroupResponseContract, "Saved; meta.warnings may hold media size notes"),
    ...AUTH,
    404: error("SETTINGS_GROUP_NOT_FOUND"),
    409: error("SETTINGS_CHANGED"),
    422: error("VALIDATION_FAILED, BRAND_COLOUR_LOW_CONTRAST, TEMPLATE_PLACEHOLDER_INVALID, TITLE_TEMPLATE_INVALID, CONFIRMATION_MISMATCH, INVALID_MENU, INVALID_HOME_LAYOUT, INVALID_YEARS, VIDEO_HOST_NOT_ALLOWED or SETTINGS_REFERENCE_INVALID"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/settings/history",
  summary: "Change history of the groups the actor may edit, newest first",
  tags,
  request: { query: listSettingsHistoryQueryContract },
  responses: { 200: json(z.array(settingsHistoryEntryContract), "Entries; meta has page, pageSize and total"), ...AUTH, 422: error("VALIDATION_FAILED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/settings/history/{id}",
  summary: "One history entry with the old and new values of the changed fields",
  tags,
  request: { params: entryParams },
  responses: { 200: json(settingsHistoryEntryDetailContract, "Entry"), ...AUTH, 404: error("SETTINGS_HISTORY_NOT_FOUND") },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/settings/history/{id}/restore",
  summary: "Put back the fields this entry changed, on top of today's value",
  tags,
  request: { params: entryParams },
  responses: {
    200: json(restoreSettingsResponseContract, "Restored; alreadyLikeThis when nothing had to change"),
    ...AUTH,
    404: error("SETTINGS_HISTORY_NOT_FOUND"),
    409: error("SETTINGS_RESTORE_INVALID or SETTINGS_CHANGED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/site-status",
  summary: "Whether the site is hidden from search, for the dashboard banner (signed in)",
  tags,
  responses: { 200: json(siteStatusContract, "Status"), 401: error("UNAUTHENTICATED") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/settings/lead-stories",
  summary: "The lead story pinned per language, read-only for the Navigation screen (siteNav)",
  tags,
  responses: { 200: json(z.array(leadStoryContract), "One entry per pinned language; empty when nothing is pinned"), ...AUTH },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/settings/seo/submit-sitemaps",
  summary: "Send the sitemaps to Search Console and IndexNow again, in the background (siteSeo)",
  tags,
  responses: { 202: json(sitemapsQueuedContract, "Queued"), ...AUTH },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/settings/seo/sitemap-status",
  summary: "The last sitemap submission's result per target (siteSeo)",
  tags,
  responses: { 200: json(sitemapSubmissionContract, "Last submission; submittedAt null before the first"), ...AUTH },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/settings/ai-crawlers/check",
  summary: "The last AI crawler check (siteAi)",
  tags,
  responses: { 200: json(aiCrawlerCheckContract, "checkedAt null before the first check"), ...AUTH },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/settings/ai-crawlers/check",
  summary: "Fetch the Arabic home as each allowed answer bot and report allowed, blocked or error (siteAi)",
  tags,
  responses: { 200: json(aiCrawlerCheckContract, "One row per allowed answer bot"), ...AUTH },
});
