import type { MenuBuiltin } from "@/shared/vocabulary/site-navigation";

export { MENU_BUILTINS, type MenuBuiltin } from "@/shared/vocabulary/site-navigation";

/** "ar" | "en": server layers don't import shared/config (ADR 011). */
type Language = "ar" | "en";

/** Empty strings: no label of the journalist's own (built-ins use the site's words, sections their name). */
export type MenuLabel = { ar: string; en: string };

/** One menu entry as saved (spec 08 §3.1): a built-in page, a static page, a section or an outside link. */
export type MenuItem =
  | { id: string; kind: "builtin"; key: MenuBuiltin; label: MenuLabel; visible: boolean }
  | { id: string; kind: "page"; pageId: string; label: MenuLabel; visible: boolean }
  | { id: string; kind: "section"; sectionId: string; label: MenuLabel; visible: boolean }
  | { id: string; kind: "link"; url: string; label: MenuLabel; visible: boolean };

const NO_LABEL: MenuLabel = { ar: "", en: "" };
const builtin = (key: MenuBuiltin, visible: boolean): MenuItem => ({ id: key, kind: "builtin", key, label: NO_LABEL, visible });

/** The prototype's menu (spec 08 §6): Long reads and Works hidden until the journalist turns them on. */
export const DEFAULT_MENU: readonly MenuItem[] = [
  builtin("home", true),
  builtin("brief", true),
  builtin("files", true),
  builtin("opinion", true),
  builtin("sections", true),
  builtin("about", true),
  builtin("long_reads", false),
  builtin("works", false),
];

/** A built-in item added at the end, hidden: shipping a new one never changes a saved menu. */
export const hiddenBuiltin = (key: MenuBuiltin): MenuItem => builtin(key, false);

/**
 * Where each built-in item goes. `null`: its page isn't built yet (brief: spec 06, long reads: spec 07,
 * works: spec 10), so the item is left out instead of linking to a missing page. "Sections" has no page
 * of its own: it expands into the sections that have articles.
 */
const BUILTIN_PATHS: Record<MenuBuiltin, string | null> = {
  home: "",
  brief: null,
  files: "/files",
  opinion: "/opinion",
  long_reads: null,
  sections: null,
  works: null,
  about: "/about",
};

export type FrameSection = { name: string; href: string };
/** A section with articles in the language, as the menu links to it. */
export type MenuSection = FrameSection & { id: string };
/** A static page published in the language (spec 08 slice 7). */
export type MenuPage = { id: string; title: string; href: string };

/** One menu entry as the frame draws it. `label` is null for built-ins without their own label: the frame uses its own words. */
export type FrameMenuItem =
  | { kind: "link"; key: string; href: string; label: string | null }
  | { kind: "sections"; key: "sections"; label: string | null; sections: FrameSection[] };

const own = (label: MenuLabel, language: Language): string | null => {
  const text = label[language].trim();
  return text === "" ? null : text;
};

/**
 * Visible items for a language (spec 08 §4, GetSiteFrame): hidden items, unbuilt pages, an empty
 * "Sections", sections without articles in the language, unpublished pages and links with no label
 * in the language are dropped.
 */
export function resolveMenu(items: readonly MenuItem[], language: Language, sections: readonly MenuSection[], pages: readonly MenuPage[] = []): FrameMenuItem[] {
  const resolved: FrameMenuItem[] = [];
  for (const item of items) {
    if (!item.visible) continue;
    const label = own(item.label, language);
    switch (item.kind) {
      case "builtin": {
        if (item.key === "sections") {
          if (sections.length > 0) resolved.push({ kind: "sections", key: "sections", label, sections: sections.map(({ name, href }) => ({ name, href })) });
          break;
        }
        const path = BUILTIN_PATHS[item.key];
        if (path !== null) resolved.push({ kind: "link", key: item.key, href: `/${language}${path}`, label });
        break;
      }
      case "section": {
        const section = sections.find((candidate) => candidate.id === item.sectionId);
        if (section) resolved.push({ kind: "link", key: item.id, href: section.href, label: label ?? section.name });
        break;
      }
      case "page": {
        const page = pages.find((candidate) => candidate.id === item.pageId);
        if (page) resolved.push({ kind: "link", key: item.id, href: page.href, label: label ?? page.title });
        break;
      }
      case "link":
        if (label) resolved.push({ kind: "link", key: item.id, href: item.url, label });
        break;
    }
  }
  return resolved;
}

/** "© {year} …" with the year filled in. */
export function copyrightFor(line: string, year: number): string {
  return line.replaceAll("{year}", String(year));
}
