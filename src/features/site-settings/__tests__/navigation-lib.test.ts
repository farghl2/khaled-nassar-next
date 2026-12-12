import { describe, expect, it } from "vitest";
import type { MenuItemDto } from "@/shared/contracts/site-settings.contract";
import { screenSummaryText } from "../lib/group-summary";
import { shownValue } from "../lib/history-values";
import { canAddItem, flaggedItemIds, isRemovable, itemName, linkItem, linkProblem, newItemId, sectionItem } from "../lib/navigation";
import { searchSettings } from "../lib/settings-search";
import { whatsappPreview } from "../lib/whatsapp-preview";

const NO_LABEL = { ar: "", en: "" };
const home: MenuItemDto = { id: "home", kind: "builtin", key: "home", label: NO_LABEL, visible: true };
const names = { builtin: (key: string) => `name:${key}`, section: (id: string) => (id === "s1" ? "سياسة" : null), page: "صفحة", missing: "قسم محذوف" };

describe("menu items on the Navigation screen", () => {
  it("gives added items a short id that isn't taken", () => {
    const ids = ["a", "a", "b"];
    expect(newItemId([{ ...home, id: "m-a" }], () => ids.shift() ?? "z")).toBe("m-b");
    expect(sectionItem([home], "s1")).toMatchObject({ kind: "section", sectionId: "s1", visible: true, label: NO_LABEL });
    expect(linkItem([home], " https://example.com/podcast ", { ar: " بودكاست ", en: "" })).toMatchObject({ kind: "link", url: "https://example.com/podcast", label: { ar: "بودكاست", en: "" } });
  });

  it("needs an https link and a label in one language at least", () => {
    expect(linkProblem("http://example.com", { ar: "أ", en: "" })).toBe("url");
    expect(linkProblem("https://example.com", { ar: " ", en: "" })).toBe("label");
    expect(linkProblem("https://example.com", { ar: "", en: "Podcast" })).toBeNull();
  });

  it("stops adding at 12 items", () => {
    expect(canAddItem(Array.from({ length: 11 }, (_, index) => ({ ...home, id: `i${index}` })))).toBe(true);
    expect(canAddItem(Array.from({ length: 12 }, (_, index) => ({ ...home, id: `i${index}` })))).toBe(false);
  });

  it("flags items whose section was deleted; only added items can be removed", () => {
    const gone: MenuItemDto = { id: "m1", kind: "section", sectionId: "s-gone", label: NO_LABEL, visible: true };
    expect([...flaggedItemIds([home, gone], [{ id: "s1", nameAr: "سياسة", nameEn: "Politics" }])]).toEqual(["m1"]);
    expect(isRemovable(home)).toBe(false);
    expect(isRemovable(gone)).toBe(true);
  });

  it("names a row by its own label, else its built-in name, section name or link", () => {
    expect(itemName(home, "ar", names)).toBe("name:home");
    expect(itemName({ ...home, label: { ar: "", en: "Front" } }, "ar", names)).toBe("Front");
    expect(itemName({ id: "m1", kind: "section", sectionId: "s1", label: NO_LABEL, visible: true }, "ar", names)).toBe("سياسة");
    expect(itemName({ id: "m2", kind: "section", sectionId: "s9", label: NO_LABEL, visible: true }, "ar", names)).toBe("قسم محذوف");
    expect(itemName({ id: "m3", kind: "link", url: "https://example.com/", label: NO_LABEL, visible: true }, "en", names)).toBe("https://example.com/");
  });
});

describe("hub summaries for navigation and social", () => {
  const t = ((key: string, options?: { count?: number }) => `${key}:${options?.count ?? ""}`) as never;

  it("joins the menu and home summaries on one line", () => {
    expect(screenSummaryText(t, "navigation", { menu: { linksShown: 6 }, home: { blocksShown: 9 } }, "ar")).toBe("settings.navigation.summary.links:6 · settings.navigation.summary.blocks:9");
    expect(screenSummaryText(t, "navigation", {}, "ar")).toBe("");
  });

  it("counts the accounts and mentions the WhatsApp channel", () => {
    expect(screenSummaryText(t, "social", { social: { accountsFilled: 2, hasWhatsappChannel: true } }, "en")).toBe("settings.social.summary.accounts:2 · settings.social.summary.whatsapp:");
  });
});

describe("history values for lists", () => {
  it("shows a menu, the home blocks and the accounts one row each, hidden ones marked", () => {
    expect(shownValue([home, { id: "m1", kind: "link", url: "https://x.test/", label: { ar: "رابط", en: "" }, visible: false }])).toEqual({
      kind: "list",
      items: [
        { name: "home", detail: null, hidden: false },
        { name: "رابط", detail: null, hidden: true },
      ],
    });
    expect(shownValue([{ key: "latest", visible: true }])).toEqual({ kind: "list", items: [{ name: "latest", detail: null, hidden: false }] });
    expect(shownValue({ x: { url: "https://x.com/k", visible: true }, instagram: { url: "", visible: false } })).toEqual({
      kind: "list",
      items: [
        { name: "x", detail: "https://x.com/k", hidden: false },
        { name: "instagram", detail: null, hidden: true },
      ],
    });
  });
});

describe("settings search for the new screens", () => {
  it("finds WhatsApp and the menu in both languages", () => {
    const screens = new Set(["navigation", "social"]);
    expect(searchSettings("واتساب", "ar", screens).map((hit) => hit.field)).toEqual(expect.arrayContaining(["whatsappChannel", "whatsappTemplate"]));
    expect(searchSettings("menu", "ar", screens)[0]).toMatchObject({ href: "/dashboard/settings/navigation#field-items" });
  });
});

describe("whatsappPreview", () => {
  it("fills the placeholders with the sample", () => {
    expect(whatsappPreview("*{title}*\n\n{points}\n\n{link} {other}", { title: "T", points: "P", link: "L" })).toBe("*T*\n\nP\n\nL {other}");
  });
});
