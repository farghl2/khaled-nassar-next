import type { MenuItemDto } from "@/shared/contracts/site-settings.contract";
import { MENU_MAX_ITEMS } from "@/shared/vocabulary/site-navigation";
import { isHttpsUrl } from "@/shared/vocabulary/social-accounts";

/** A section the menu can link to, as the Navigation screen lists them. */
export type MenuSectionOption = { id: string; nameAr: string; nameEn: string };

const NO_LABEL = { ar: "", en: "" };

/** A short id for an item added on this screen (≤ 40 characters, unique in the menu). */
export function newItemId(existing: readonly MenuItemDto[], random: () => string = () => crypto.randomUUID().slice(0, 8)): string {
  const taken = new Set(existing.map((item) => item.id));
  let id = `m-${random()}`;
  while (taken.has(id)) id = `m-${random()}`;
  return id;
}

export function sectionItem(existing: readonly MenuItemDto[], sectionId: string): MenuItemDto {
  return { id: newItemId(existing), kind: "section", sectionId, label: NO_LABEL, visible: true };
}

export function linkItem(existing: readonly MenuItemDto[], url: string, label: { ar: string; en: string }): MenuItemDto {
  return { id: newItemId(existing), kind: "link", url: url.trim(), label: { ar: label.ar.trim(), en: label.en.trim() }, visible: true };
}

/** Why an outside link can't be added yet, or null: an https link and a label in at least one language. */
export function linkProblem(url: string, label: { ar: string; en: string }): "url" | "label" | null {
  if (!isHttpsUrl(url.trim())) return "url";
  if (label.ar.trim() === "" && label.en.trim() === "") return "label";
  return null;
}

export const canAddItem = (items: readonly MenuItemDto[]) => items.length < MENU_MAX_ITEMS;

/**
 * Items that point to something gone (spec 08 §8.1, "flagged items"): a deleted section. Hidden on the site
 * already; the journalist removes them here. Page items are checked when pages exist (spec 08 slice 7).
 */
export function flaggedItemIds(items: readonly MenuItemDto[], sections: readonly MenuSectionOption[]): Set<string> {
  const live = new Set(sections.map((section) => section.id));
  return new Set(items.filter((item) => item.kind === "section" && !live.has(item.sectionId)).map((item) => item.id));
}

/** Added items can be removed; built-ins can only be hidden, so the menu always knows them. */
export const isRemovable = (item: MenuItemDto) => item.kind !== "builtin";

/** The name a row shows: the journalist's label in the dashboard language, else the item's own name. */
export function itemName(item: MenuItemDto, language: "ar" | "en", names: { builtin: (key: string) => string; section: (id: string) => string | null; page: string; missing: string }): string {
  const own = item.label[language].trim() || item.label[language === "ar" ? "en" : "ar"].trim();
  if (own) return own;
  switch (item.kind) {
    case "builtin":
      return names.builtin(item.key);
    case "section":
      return names.section(item.sectionId) ?? names.missing;
    case "page":
      return names.page;
    case "link":
      return item.url;
  }
}
