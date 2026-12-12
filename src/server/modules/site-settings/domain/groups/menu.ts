import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { isHttpsUrl } from "@/shared/vocabulary/social-accounts";
import { MENU_BUILTINS, MENU_MAX_ITEMS, type MenuBuiltin } from "@/shared/vocabulary/site-navigation";
import type { SettingsGroup } from "../settings-group";
import { DEFAULT_MENU, hiddenBuiltin, type MenuItem } from "../site-menu";
import { InvalidMenuError } from "../site-settings-errors";

/** The public menu: order, labels, visibility, and added pages, sections and links (A-SITE-04). */
export type MenuValue = { items: MenuItem[] };

const isBuiltinKey = (key: unknown): key is MenuBuiltin => (MENU_BUILTINS as readonly unknown[]).includes(key);

export const menuGroup: SettingsGroup<MenuValue> = {
  key: "menu",
  permission: "siteNav",
  tags: [CACHE_TAGS.settings("menu")],
  defaults: { items: [...DEFAULT_MENU] },
  mediaOwnerId: "00000000-0000-4000-8000-5e7700000002",
  mediaFields: [],
  check(value) {
    const { items } = value;
    if (items.length > MENU_MAX_ITEMS) throw new InvalidMenuError(`at most ${MENU_MAX_ITEMS} items`);
    const ids = new Set<string>();
    const builtins = new Set<MenuBuiltin>();
    for (const item of items) {
      if (ids.has(item.id)) throw new InvalidMenuError(`item ${item.id} is listed twice`);
      ids.add(item.id);
      if (item.kind === "builtin") {
        if (builtins.has(item.key)) throw new InvalidMenuError(`${item.key} is listed twice`);
        builtins.add(item.key);
      }
      if (item.kind === "link" && !isHttpsUrl(item.url)) throw new InvalidMenuError("links must start with https://");
    }
  },
  /** Built-ins dropped from the code are removed; new ones are added at the end, hidden. */
  normalise(value) {
    const items = Array.isArray(value.items) ? value.items : [];
    const kept = items.filter((item) => item.kind !== "builtin" || isBuiltinKey(item.key));
    const present = new Set(kept.flatMap((item) => (item.kind === "builtin" ? [item.key] : [])));
    return { items: [...kept, ...MENU_BUILTINS.filter((key) => !present.has(key)).map(hiddenBuiltin)] };
  },
  references(value) {
    return {
      field: "items",
      sectionIds: value.items.flatMap((item) => (item.kind === "section" ? [item.sectionId] : [])),
      pageIds: value.items.flatMap((item) => (item.kind === "page" ? [item.pageId] : [])),
    };
  },
  summary: (value) => ({ linksShown: value.items.filter((item) => item.visible).length, linksTotal: value.items.length }),
  fieldLabels: {
    items: { ar: "روابط القائمة", en: "Menu links" },
  },
};
