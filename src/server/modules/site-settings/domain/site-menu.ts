/** "ar" | "en": server layers don't import shared/config (ADR 011). */
type Language = "ar" | "en";

/** The built-in menu items (spec 08 §3.1, `menu` group). The `menu` group itself comes with slice 4. */
export const MENU_BUILTINS = ["home", "brief", "files", "opinion", "long_reads", "sections", "works", "about"] as const;
export type MenuBuiltin = (typeof MENU_BUILTINS)[number];

export type MenuItem = { builtin: MenuBuiltin; visible: boolean };

/** The prototype's menu (spec 08 §6): Long reads and Works hidden until the journalist turns them on. */
export const DEFAULT_MENU: readonly MenuItem[] = [
  { builtin: "home", visible: true },
  { builtin: "brief", visible: true },
  { builtin: "files", visible: true },
  { builtin: "opinion", visible: true },
  { builtin: "sections", visible: true },
  { builtin: "about", visible: true },
  { builtin: "long_reads", visible: false },
  { builtin: "works", visible: false },
];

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

/** One menu entry as the frame draws it. `label` is null for built-ins: the frame uses its own words. */
export type FrameMenuItem =
  | { kind: "link"; key: MenuBuiltin; href: string; label: string | null }
  | { kind: "sections"; key: "sections"; label: string | null; sections: FrameSection[] };

/** Visible items for a language: hidden ones, unbuilt pages and an empty "Sections" are dropped. */
export function resolveMenu(items: readonly MenuItem[], language: Language, sections: readonly FrameSection[]): FrameMenuItem[] {
  const resolved: FrameMenuItem[] = [];
  for (const item of items) {
    if (!item.visible) continue;
    if (item.builtin === "sections") {
      if (sections.length > 0) resolved.push({ kind: "sections", key: "sections", label: null, sections: [...sections] });
      continue;
    }
    const path = BUILTIN_PATHS[item.builtin];
    if (path !== null) resolved.push({ kind: "link", key: item.builtin, href: `/${language}${path}`, label: null });
  }
  return resolved;
}

/** "© {year} …" with the year filled in. */
export function copyrightFor(line: string, year: number): string {
  return line.replaceAll("{year}", String(year));
}
