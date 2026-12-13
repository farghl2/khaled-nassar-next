import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { SettingsGroup } from "../settings-group";

/**
 * The daily brief settings (spec 06 §2.11): when a brief usually goes out, "HH:mm" in Kuwait time.
 * The schedule picker starts at this time and the brief page says "today's brief comes out at 7:00".
 * Each brief can still pick another time. The format is checked by the contract.
 */
export type BriefSettingsValue = { usualTime: string };

export const BRIEF_SETTINGS_DEFAULTS: BriefSettingsValue = { usualTime: "07:00" };

export const briefGroup: SettingsGroup<BriefSettingsValue> = {
  key: "brief",
  // The person who prepares the brief sets its time, not whoever edits the site (spec 06 §2.11).
  permission: "brief",
  // The brief pages read the usual time for "not out yet"; the brief lists refresh with `briefs:{lang}`.
  tags: [CACHE_TAGS.settings("brief"), CACHE_TAGS.briefs("ar"), CACHE_TAGS.briefs("en")],
  defaults: BRIEF_SETTINGS_DEFAULTS,
  mediaOwnerId: "00000000-0000-4000-8000-5e7700000009",
  mediaFields: [],
  check() {
    // The "HH:mm" format is checked by the contract.
  },
  summary: (value) => ({ usualTime: value.usualTime }),
  fieldLabels: {
    usualTime: { ar: "وقت الموجز المعتاد", en: "Usual brief time" },
  },
};
