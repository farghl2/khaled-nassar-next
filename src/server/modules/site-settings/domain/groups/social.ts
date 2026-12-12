import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { SOCIAL_NETWORKS, type SocialNetwork } from "@/shared/vocabulary/social-accounts";
import { WHATSAPP_PLACEHOLDERS } from "@/shared/vocabulary/site-navigation";
import type { Bilingual, SettingsGroup } from "../settings-group";
import { TemplatePlaceholderInvalidError } from "../site-settings-errors";
import { placeholdersIn } from "./identity";

/** `url` "": no account. */
export type SocialAccount = { url: string; visible: boolean };

/** Social accounts, the WhatsApp channel per language and the WhatsApp post template (A-SITE-07). */
export type SocialValue = {
  accounts: Record<SocialNetwork, SocialAccount>;
  /** "" in English: the Arabic channel is used. */
  whatsappChannel: Bilingual;
  /** Used by spec 03's "Share on WhatsApp"; must contain `{link}`. */
  whatsappTemplate: string;
};

const NO_ACCOUNT: SocialAccount = { url: "", visible: true };

export const SOCIAL_DEFAULTS: SocialValue = {
  accounts: Object.fromEntries(SOCIAL_NETWORKS.map((network) => [network, NO_ACCOUNT])) as Record<SocialNetwork, SocialAccount>,
  whatsappChannel: { ar: "", en: "" },
  whatsappTemplate: "*{title}*\n\n{points}\n\n{link}",
};

export const socialGroup: SettingsGroup<SocialValue> = {
  key: "social",
  permission: "siteSocial",
  tags: [CACHE_TAGS.settings("social")],
  defaults: SOCIAL_DEFAULTS,
  mediaOwnerId: "00000000-0000-4000-8000-5e7700000004",
  mediaFields: [],
  check(value) {
    const used = placeholdersIn(value.whatsappTemplate);
    if (!used.includes("link") || used.some((name) => !(WHATSAPP_PLACEHOLDERS as readonly string[]).includes(name))) {
      throw new TemplatePlaceholderInvalidError("whatsappTemplate", WHATSAPP_PLACEHOLDERS);
    }
  },
  /** A network added to the code since the save starts with no account. */
  normalise(value) {
    const stored = typeof value.accounts === "object" && value.accounts !== null ? value.accounts : SOCIAL_DEFAULTS.accounts;
    const accounts = Object.fromEntries(SOCIAL_NETWORKS.map((network) => [network, stored[network] ?? NO_ACCOUNT])) as Record<SocialNetwork, SocialAccount>;
    return { ...value, accounts };
  },
  summary: (value) => ({ accountsFilled: SOCIAL_NETWORKS.filter((network) => value.accounts[network].url !== "").length, hasWhatsappChannel: value.whatsappChannel.ar !== "" }),
  fieldLabels: {
    accounts: { ar: "الحسابات", en: "Accounts" },
    whatsappChannel: { ar: "قناة الواتساب", en: "WhatsApp channel" },
    whatsappTemplate: { ar: "قالب الواتساب", en: "WhatsApp template" },
  },
};
