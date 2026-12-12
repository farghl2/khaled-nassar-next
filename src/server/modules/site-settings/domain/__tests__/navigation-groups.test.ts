import { HOME_BLOCKS, MENU_BUILTINS } from "@/shared/vocabulary/site-navigation";
import { homeGroup, type HomeValue } from "../groups/home";
import { menuGroup, type MenuValue } from "../groups/menu";
import { SOCIAL_DEFAULTS, socialGroup } from "../groups/social";
import { normaliseValue } from "../settings-value";
import type { MenuItem } from "../site-menu";
import { InvalidHomeLayoutError, InvalidMenuError, TemplatePlaceholderInvalidError } from "../site-settings-errors";

const NOW = new Date("2026-12-12T10:00:00Z");
const checkMenu = (items: MenuItem[]) => menuGroup.check({ items }, { before: menuGroup.defaults, now: NOW });
const link = (id: string, url = "https://example.com/"): MenuItem => ({ id, kind: "link", url, label: { ar: "رابط", en: "" }, visible: true });

describe("menu rules (spec 08 §3.1)", () => {
  it("accepts up to 12 items and refuses the 13th", () => {
    const twelve = [...menuGroup.defaults.items, ...["a", "b", "c", "d"].map((id) => link(id))];
    expect(twelve).toHaveLength(12);
    expect(() => checkMenu(twelve)).not.toThrow();
    expect(() => checkMenu([...twelve, link("e")])).toThrow(InvalidMenuError);
  });

  it("refuses a built-in item twice", () => {
    const [home] = menuGroup.defaults.items as [MenuItem];
    expect(() => checkMenu([home, { ...home, id: "home-2" }])).toThrow(InvalidMenuError);
  });

  it("refuses repeated item ids", () => {
    expect(() => checkMenu([link("a"), link("a", "https://example.org/")])).toThrow(InvalidMenuError);
  });

  it("refuses links that aren't https", () => {
    expect(() => checkMenu([link("a", "http://example.com/")])).toThrow(InvalidMenuError);
    expect(() => checkMenu([link("a", "javascript:alert(1)")])).toThrow(InvalidMenuError);
  });

  it("names the sections and pages it points to", () => {
    const value: MenuValue = {
      items: [
        { id: "s", kind: "section", sectionId: "sec-1", label: { ar: "", en: "" }, visible: true },
        { id: "p", kind: "page", pageId: "page-1", label: { ar: "", en: "" }, visible: false },
      ],
    };
    expect(menuGroup.references?.(value)).toEqual({ field: "items", sectionIds: ["sec-1"], pageIds: ["page-1"] });
  });

  it("adds built-ins shipped since the save at the end, hidden, and drops retired ones", () => {
    const stored = { items: [{ id: "opinion", kind: "builtin", key: "opinion", label: { ar: "", en: "" }, visible: true }, { id: "old", kind: "builtin", key: "podcast", label: { ar: "", en: "" }, visible: true }, link("a")] };
    const value = normaliseValue(menuGroup, stored);
    expect(value.items[0]).toMatchObject({ key: "opinion", visible: true });
    expect(value.items[1]).toMatchObject({ id: "a" });
    expect(value.items.filter((item) => item.kind === "builtin")).toHaveLength(MENU_BUILTINS.length);
    expect(value.items.slice(2).every((item) => !item.visible)).toBe(true);
  });
});

describe("home layout rules (spec 08 §3.1)", () => {
  const check = (value: HomeValue) => homeGroup.check(value, { before: homeGroup.defaults, now: NOW });

  it("needs every block exactly once", () => {
    const blocks = homeGroup.defaults.blocks;
    expect(() => check({ blocks: [...blocks].reverse() })).not.toThrow();
    expect(() => check({ blocks: blocks.slice(1) })).toThrow(InvalidHomeLayoutError);
    expect(() => check({ blocks: [...blocks.slice(1), blocks[1] as HomeValue["blocks"][number]] })).toThrow(InvalidHomeLayoutError);
  });

  it("adds blocks shipped since the save at the end, hidden, and drops unknown and repeated ones", () => {
    const value = normaliseValue(homeGroup, { blocks: [{ key: "latest", visible: true }, { key: "latest", visible: false }, { key: "ads", visible: true }] });
    expect(value.blocks[0]).toEqual({ key: "latest", visible: true });
    expect(value.blocks).toHaveLength(HOME_BLOCKS.length);
    expect(value.blocks.slice(1).every((block) => !block.visible)).toBe(true);
  });
});

describe("social rules (spec 08 §3.1)", () => {
  const check = (whatsappTemplate: string) => socialGroup.check({ ...SOCIAL_DEFAULTS, whatsappTemplate }, { before: SOCIAL_DEFAULTS, now: NOW });

  it("needs {link} in the WhatsApp template and allows only {title}, {points} and {link}", () => {
    expect(() => check("{title} {link}")).not.toThrow();
    expect(() => check("{title} {points}")).toThrow(TemplatePlaceholderInvalidError);
    expect(() => check("{link} {author}")).toThrow(TemplatePlaceholderInvalidError);
  });

  it("gives networks added since the save no account", () => {
    const value = normaliseValue(socialGroup, { accounts: { x: { url: "https://x.com/k", visible: true } } });
    expect(value.accounts.x.url).toBe("https://x.com/k");
    expect(value.accounts.instagram).toEqual({ url: "", visible: true });
    expect(value.whatsappTemplate).toBe(SOCIAL_DEFAULTS.whatsappTemplate);
  });
});
