import { describe, expect, it } from "vitest";
import { activeNavItem, filterNavByPermissions } from "../config/navigation";

describe("dashboard navigation: Settings", () => {
  it("shows Settings to staff with any Site permission, and not to others", () => {
    const keys = (permissions: string[]) => filterNavByPermissions({ isOwner: false, permissions: permissions as never }).map((item) => item.key);
    expect(keys(["siteSocial"])).toContain("settings");
    expect(keys(["siteIntegrations"])).toContain("settings");
    expect(keys(["publish"])).not.toContain("settings");
    expect(filterNavByPermissions({ isOwner: true, permissions: [] }).map((item) => item.key)).toContain("settings");
  });

  it("marks Settings as the current page on every settings screen", () => {
    expect(activeNavItem("/dashboard/settings/identity")?.key).toBe("settings");
    expect(activeNavItem("/dashboard/settings")?.key).toBe("settings");
  });
});
