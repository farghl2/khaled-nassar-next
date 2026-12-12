import { copyrightFor, DEFAULT_MENU, resolveMenu } from "../site-menu";

describe("resolveMenu", () => {
  const sections = [{ name: "سياسة", href: "/ar/sections/politics" }];

  it("keeps visible built pages in order, in the language's paths", () => {
    const menu = resolveMenu(DEFAULT_MENU, "ar", sections);
    expect(menu.map((item) => item.key)).toEqual(["home", "files", "opinion", "sections", "about"]);
    expect(menu[0]).toEqual({ kind: "link", key: "home", href: "/ar", label: null });
    expect(menu[1]).toMatchObject({ href: "/ar/files" });
  });

  it("drops hidden items", () => {
    const menu = resolveMenu([{ builtin: "files", visible: false }, { builtin: "opinion", visible: true }], "en", []);
    expect(menu).toEqual([{ kind: "link", key: "opinion", href: "/en/opinion", label: null }]);
  });

  it("drops items whose page isn't built yet", () => {
    expect(resolveMenu([{ builtin: "brief", visible: true }, { builtin: "works", visible: true }, { builtin: "long_reads", visible: true }], "ar", [])).toEqual([]);
  });

  it("expands Sections, and drops it when no section has articles in the language", () => {
    expect(resolveMenu([{ builtin: "sections", visible: true }], "ar", sections)).toEqual([{ kind: "sections", key: "sections", label: null, sections }]);
    expect(resolveMenu([{ builtin: "sections", visible: true }], "ar", [])).toEqual([]);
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
