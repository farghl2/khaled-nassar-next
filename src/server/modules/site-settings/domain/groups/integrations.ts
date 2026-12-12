import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { SettingsGroup } from "../settings-group";

/**
 * The Google ids (A-SET-02, spec 08 §2.14): "" until filled. The shape check (formats) is in the contract.
 * The key is in site_secret and the connection state in site_status: neither enters the history.
 */
export type IntegrationsValue = { measurementId: string; propertyId: string; searchConsoleSite: string };

export const INTEGRATIONS_DEFAULTS: IntegrationsValue = { measurementId: "", propertyId: "", searchConsoleSite: "" };

export const integrationsGroup: SettingsGroup<IntegrationsValue> = {
  key: "integrations",
  permission: "siteIntegrations",
  // The site frame reads the Measurement ID for the GA tag.
  tags: [CACHE_TAGS.settings("integrations")],
  defaults: INTEGRATIONS_DEFAULTS,
  mediaOwnerId: "00000000-0000-4000-8000-5e7700000008",
  mediaFields: [],
  check() {
    // Formats are checked by the contract.
  },
  summary: (value) => ({ idsFilled: [value.measurementId, value.propertyId, value.searchConsoleSite].filter((id) => id !== "").length }),
  fieldLabels: {
    measurementId: { ar: "معرّف القياس (Measurement ID)", en: "Measurement ID" },
    propertyId: { ar: "معرّف الموقع في GA4 (Property ID)", en: "Property ID" },
    searchConsoleSite: { ar: "موقع Search Console", en: "Search Console site" },
  },
};
