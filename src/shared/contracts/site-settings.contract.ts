import { z } from "zod";
import { isHexColour } from "@/shared/vocabulary/brand-colour";
import { HOME_BLOCKS, MENU_BUILTINS, MENU_MAX_ITEMS } from "@/shared/vocabulary/site-navigation";
import { isHttpsUrl, SOCIAL_NETWORKS, socialUrl, type SocialNetwork } from "@/shared/vocabulary/social-accounts";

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

/** Every group's value schema by key. Adding a group adds one entry here (spec 08 §3.1). */
export const settingsValueContracts = {
  identity: identityValueContract,
  menu: menuValueContract,
  home: homeValueContract,
  social: socialValueContract,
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

export const settingsGroupResponseContract = z
  .object({
    key: z.string(),
    value: z.union([identityValueContract, menuValueContract, homeValueContract, socialValueContract]),
    version: z.number().int(),
    updatedAt: z.iso.datetime().nullable(),
    updatedBy: person.nullable(),
    media: z.record(z.string(), mediaPreview),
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
  })
  .meta({ id: "SettingsHistoryEntry" });

export const settingsHistoryEntryDetailContract = settingsHistoryEntryContract
  .extend({ before: z.record(z.string(), z.unknown()), after: z.record(z.string(), z.unknown()) })
  .meta({ id: "SettingsHistoryEntryDetail" });

export const siteStatusContract = z
  .object({
    hiddenFromSearch: z.boolean(),
    reason: z.enum(["setting", "not_production"]).nullable(),
    googleConnection: z.enum(["not_connected", "connected", "failing"]),
  })
  .meta({ id: "SiteStatus" });

/** Value of each group, by key. */
export type SettingsValues = { [Key in SettingsGroupKey]: z.infer<(typeof settingsValueContracts)[Key]> };

export type MediaPreviewDto = z.infer<typeof mediaPreview>;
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
