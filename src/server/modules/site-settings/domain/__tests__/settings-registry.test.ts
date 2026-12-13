import { IDENTITY_DEFAULTS, identityGroup, placeholdersIn } from "../groups/identity";
import { findSettingsGroup, settingsGroups } from "../settings-registry";
import { changedPaths, normaliseValue, pickFields, restoredValue, sameValue } from "../settings-value";
import { BrandColourLowContrastError, TemplatePlaceholderInvalidError } from "../site-settings-errors";

const NOW = new Date("2026-12-12T10:00:00Z");
const context = { before: IDENTITY_DEFAULTS, now: NOW };

describe("settings registry (spec 08 §3.1)", () => {
  it("gives every group a default that passes its own rules, a permission and its cache tag", () => {
    for (const group of settingsGroups()) {
      expect(() => group.check(group.defaults, { before: group.defaults, now: NOW })).not.toThrow();
      expect(group.tags).toContain(`settings:${group.key}`);
      // Site groups use a Site permission; the daily brief's time belongs to whoever prepares it (spec 06 §2.11).
      expect(group.permission).toMatch(group.key === "brief" ? /^brief$/ : /^site/);
      for (const field of Object.keys(group.defaults)) expect(group.fieldLabels[field], `${group.key}.${field} label`).toBeDefined();
    }
  });

  it("finds known keys only", () => {
    expect(findSettingsGroup("identity")?.key).toBe("identity");
    expect(findSettingsGroup("brief")?.permission).toBe("brief");
    expect(findSettingsGroup("toString")).toBeNull();
    expect(findSettingsGroup("ads")).toBeNull();
  });
});

describe("normalising a stored value", () => {
  it("gives the default when nothing is stored or the row isn't an object", () => {
    expect(normaliseValue(identityGroup, undefined)).toEqual(IDENTITY_DEFAULTS);
    expect(normaliseValue(identityGroup, [1, 2])).toEqual(IDENTITY_DEFAULTS);
  });

  it("drops unknown fields and fills fields added since the save", () => {
    const { defaultTheme: _missing, ...older } = IDENTITY_DEFAULTS;
    const value = normaliseValue(identityGroup, { ...older, brandColour: "#1f4e8c", retiredField: true });
    expect(value).not.toHaveProperty("retiredField");
    expect(value.brandColour).toBe("#1f4e8c");
    expect(value.defaultTheme).toBe(IDENTITY_DEFAULTS.defaultTheme);
  });
});

describe("changed fields and restore (spec 08 §2.2)", () => {
  it("compares deeply; a list is one field; no change gives none", () => {
    expect(sameValue({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true);
    expect(sameValue([1, 2], [2, 1])).toBe(false);
    expect(changedPaths(IDENTITY_DEFAULTS, { ...IDENTITY_DEFAULTS })).toEqual([]);
    expect(changedPaths(IDENTITY_DEFAULTS, { ...IDENTITY_DEFAULTS, siteName: { ar: "اسم", en: "Name" }, brandColour: "#1f4e8c" })).toEqual(["siteName", "brandColour"]);
  });

  it("puts back only the entry's changed fields; later changes to other fields stay", () => {
    const entry = { changedPaths: ["brandColour"], before: { ...IDENTITY_DEFAULTS, brandColour: "#0e6b5c" } };
    const current = { ...IDENTITY_DEFAULTS, brandColour: "#1f4e8c", defaultTheme: "dark" as const };
    const restored = restoredValue(current, entry);
    expect(restored.brandColour).toBe("#0e6b5c");
    expect(restored.defaultTheme).toBe("dark");
    expect(changedPaths(restoredValue(restored, entry), restored)).toEqual([]);
  });

  it("picks only the named fields", () => {
    expect(pickFields(IDENTITY_DEFAULTS, ["brandColour", "unknown"])).toEqual({ brandColour: IDENTITY_DEFAULTS.brandColour });
  });
});

describe("identity rules", () => {
  it("refuses a brand colour under 4.5:1 with both ratios", () => {
    const attempt = () => identityGroup.check({ ...IDENTITY_DEFAULTS, brandColour: "#4fbfa8" }, context);
    expect(attempt).toThrow(BrandColourLowContrastError);
    try {
      attempt();
    } catch (error) {
      expect((error as BrandColourLowContrastError).meta).toMatchObject({ onBackground: 2.09 });
    }
  });

  it("accepts a warning colour", () => {
    expect(() => identityGroup.check({ ...IDENTITY_DEFAULTS, brandColour: "#00796b" }, context)).not.toThrow();
  });

  it("allows only {year} in the copyright line", () => {
    expect(placeholdersIn("© {year} {name}")).toEqual(["year", "name"]);
    expect(() => identityGroup.check({ ...IDENTITY_DEFAULTS, copyrightLine: { ar: "© {year}", en: "© {month}" } }, context)).toThrow(TemplatePlaceholderInvalidError);
    expect(() => identityGroup.check({ ...IDENTITY_DEFAULTS, copyrightLine: { ar: "حقوق", en: "Rights" } }, context)).not.toThrow();
  });

  it("summarises for the hub", () => {
    expect(identityGroup.summary(IDENTITY_DEFAULTS)).toEqual({ siteName: IDENTITY_DEFAULTS.siteName, defaultTheme: "light", brandColour: "#0e6b5c", hasLogo: false });
  });
});
