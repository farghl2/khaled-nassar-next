import { ALL_PERMISSIONS, PERMISSIONS } from "@/shared/vocabulary/permissions";
import { PERMISSION_CATALOG, SENSITIVE_PERMISSIONS, catalogEntry } from "../permission-catalog";

describe("permission catalog", () => {
  it("describes every permission key exactly once", () => {
    const keys = PERMISSION_CATALOG.map((entry) => entry.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual([...ALL_PERMISSIONS].sort());
  });

  it("puts each permission in the group the contract lists it under", () => {
    for (const [group, keys] of Object.entries(PERMISSIONS)) {
      for (const key of keys) expect(catalogEntry(key).group).toBe(group);
    }
  });

  it("has a name and a one-line description in both languages", () => {
    for (const entry of PERMISSION_CATALOG) {
      for (const text of [entry.nameAr, entry.nameEn, entry.descriptionAr, entry.descriptionEn]) {
        expect(text.trim().length).toBeGreaterThan(0);
        expect(text).not.toContain("\n");
      }
    }
  });

  it("only requires permissions that exist, never itself", () => {
    for (const entry of PERMISSION_CATALOG) {
      for (const required of entry.requires) {
        expect(ALL_PERMISSIONS).toContain(required);
        expect(required).not.toBe(entry.key);
      }
    }
  });

  it("marks the sensitive permissions from A-USER-04", () => {
    expect([...SENSITIVE_PERMISSIONS].sort()).toEqual(["adsMoney", "delete", "people", "siteIntegrations", "siteSeo"]);
  });

  it("orders entries by their position in the matrix", () => {
    const positions = PERMISSION_CATALOG.map((entry) => entry.position);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });
});

describe("catalogEntry", () => {
  it("refuses a key that isn't in the catalog", () => {
    expect(() => catalogEntry("notAPermission" as never)).toThrow(/Unknown permission/);
  });
});
