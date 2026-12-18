import { copyrightFor, DEFAULT_MENU, resolveMenu, type MenuItem } from "../site-menu";

const NO_LABEL = { ar: "", en: "" };
const item = (key: Extract<MenuItem, { kind: "builtin" }>["key"], visible = true): MenuItem => ({ id: key, kind: "builtin", key, label: NO_LABEL, visible });

describe("resolveMenu", () => {
  const sections = [{ id: "s1", name: "سياسة", href: "/ar/sections/politics" }];

  it("keeps visible built pages in order, in the language's paths", () => {
    const menu = resolveMenu(DEFAULT_MENU, "ar", sections);
    expect(menu.map((entry) => entry.key)).toEqual(["home", "brief", "files", "opinion", "sections", "about"]);
    expect(menu[0]).toEqual({ kind: "link", key: "home", href: "/ar", label: null });
    expect(menu[1]).toMatchObject({ href: "/ar/brief" });
    expect(menu[2]).toMatchObject({ href: "/ar/files" });
  });

  it("drops hidden items", () => {
    expect(resolveMenu([item("files", false), item("opinion")], "en", [])).toEqual([{ kind: "link", key: "opinion", href: "/en/opinion", label: null }]);
  });

  it("drops items whose page isn't built yet", () => {
    expect(resolveMenu([item("long_reads")], "ar", [])).toEqual([]);
  });

  it("links Works to its page (spec 10) once the journalist shows it", () => {
    expect(resolveMenu([item("works")], "en", [])).toEqual([{ kind: "link", key: "works", href: "/en/works", label: null }]);
  });

  it("expands Sections, and drops it when no section has articles in the language", () => {
    expect(resolveMenu([item("sections")], "ar", sections)).toEqual([{ kind: "sections", key: "sections", label: null, sections: [{ name: "سياسة", href: "/ar/sections/politics" }] }]);
    expect(resolveMenu([item("sections")], "ar", [])).toEqual([]);
  });

  it("uses the journalist's label for the language, else the site's words", () => {
    const renamed: MenuItem = { id: "opinion", kind: "builtin", key: "opinion", label: { ar: "مقالاتي", en: " " }, visible: true };
    expect(resolveMenu([renamed], "ar", [])[0]).toMatchObject({ label: "مقالاتي" });
    expect(resolveMenu([renamed], "en", [])[0]).toMatchObject({ label: null });
  });

  it("links a section item to its section, named after it, and drops it when the section has no articles here", () => {
    const sectionItem: MenuItem = { id: "m1", kind: "section", sectionId: "s1", label: NO_LABEL, visible: true };
    expect(resolveMenu([sectionItem], "ar", sections)).toEqual([{ kind: "link", key: "m1", href: "/ar/sections/politics", label: "سياسة" }]);
    expect(resolveMenu([sectionItem], "ar", [])).toEqual([]);
  });

  it("drops a page item until its page is published in the language", () => {
    const pageItem: MenuItem = { id: "m2", kind: "page", pageId: "p1", label: NO_LABEL, visible: true };
    expect(resolveMenu([pageItem], "ar", [])).toEqual([]);
    expect(resolveMenu([pageItem], "ar", [], [{ id: "p1", title: "تواصل", href: "/ar/contact" }])).toEqual([{ kind: "link", key: "m2", href: "/ar/contact", label: "تواصل" }]);
  });

  it("shows an outside link only in the languages it has a label for", () => {
    const link: MenuItem = { id: "m3", kind: "link", url: "https://example.com/", label: { ar: "بودكاست", en: "" }, visible: true };
    expect(resolveMenu([link], "ar", [])).toEqual([{ kind: "link", key: "m3", href: "https://example.com/", label: "بودكاست" }]);
    expect(resolveMenu([link], "en", [])).toEqual([]);
  });
});

describe("copyrightFor", () => {
  it("fills every {year}", () => {
    expect(copyrightFor("© {year} آخر الأخبار", 2026)).toBe("© 2026 آخر الأخبار");
    expect(copyrightFor("{year}–{year}", 2027)).toBe("2027–2027");
  });

  it("leaves a line without a placeholder alone", () => {
    expect(copyrightFor("All rights reserved", 2026)).toBe("All rights reserved");
  });
});
