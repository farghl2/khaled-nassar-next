import { aboutGroup } from "./groups/about";
import { aiCrawlersGroup } from "./groups/ai-crawlers";
import { briefGroup } from "./groups/brief";
import { homeGroup } from "./groups/home";
import { identityGroup } from "./groups/identity";
import { integrationsGroup } from "./groups/integrations";
import { menuGroup } from "./groups/menu";
import { seoGroup } from "./groups/seo";
import { socialGroup } from "./groups/social";
import type { SettingsGroup, SettingsKey } from "./settings-group";

/**
 * Every settings group the app knows (spec 08 §3.1). Adding a group (e.g. `ads` in spec 12) is one
 * entry here plus its value contract in src/shared/contracts/site-settings.contract.ts.
 */
const REGISTRY: Readonly<Record<SettingsKey, SettingsGroup>> = {
  identity: identityGroup as unknown as SettingsGroup,
  menu: menuGroup as unknown as SettingsGroup,
  home: homeGroup as unknown as SettingsGroup,
  social: socialGroup as unknown as SettingsGroup,
  seo: seoGroup as unknown as SettingsGroup,
  about: aboutGroup as unknown as SettingsGroup,
  ai_crawlers: aiCrawlersGroup as unknown as SettingsGroup,
  integrations: integrationsGroup as unknown as SettingsGroup,
  // Spec 06 §2.11: the daily brief's usual time, edited with the `brief` permission.
  brief: briefGroup as unknown as SettingsGroup,
};

export const SETTINGS_KEYS = Object.keys(REGISTRY) as SettingsKey[];

export function isSettingsKey(key: string): key is SettingsKey {
  return Object.hasOwn(REGISTRY, key);
}

/** The group for a key, or null when the app doesn't know it. */
export function findSettingsGroup(key: string): SettingsGroup | null {
  return isSettingsKey(key) ? REGISTRY[key] : null;
}

export function settingsGroups(): SettingsGroup[] {
  return SETTINGS_KEYS.map((key) => REGISTRY[key]);
}
