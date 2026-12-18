import { describe, expect, it } from "vitest";
import { activeNavItem, filterNavByPermissions } from "../config/navigation";

describe("dashboard navigation: Settings", () => {
  it("shows Settings to staff with any Site permission, and not to others", () => {
    const keys = (permissions: string[]) => filterNavByPermissions({ isOwner: false, permissions: permissions as never }).map((item) => item.key);
    expect(keys(["siteSocial"])).toContain("settings");
    expect(keys(["siteIntegrations"])).toContain("settings");
    expect(keys(["publish"])).not.toContain("settings");
    expect(keys(["brief"])).toContain("settings");
    expect(filterNavByPermissions({ isOwner: true, permissions: [] }).map((item) => item.key)).toContain("settings");
  });

  it("shows the daily brief to staff with the brief permission, in the phone's bottom bar", () => {
    const items = filterNavByPermissions({ isOwner: false, permissions: ["brief"] });
    const brief = items.find((item) => item.key === "brief");
    expect(brief).toMatchObject({ href: "/dashboard/brief", labelKey: "dashboard.nav.brief", inBottomBar: true });
    expect(filterNavByPermissions({ isOwner: false, permissions: ["publish"] }).map((item) => item.key)).not.toContain("brief");
    expect(activeNavItem("/dashboard/brief/11111111-1111-4111-8111-111111111111")?.key).toBe("brief");
  });

  it("shows the breaking banner screen to staff with breaking, in the sidebar only (spec 06 §8)", () => {
    const items = filterNavByPermissions({ isOwner: false, permissions: ["breaking"] });
    const breaking = items.find((item) => item.key === "breaking");
    expect(breaking).toMatchObject({ href: "/dashboard/breaking", labelKey: "dashboard.nav.breaking", group: "content" });
    expect(breaking?.inBottomBar).toBeFalsy();
    expect(items.find((item) => item.key === "quickPublish")?.inBottomBar).toBe(true);
    expect(filterNavByPermissions({ isOwner: false, permissions: ["publish"] }).map((item) => item.key)).not.toContain("breaking");
    expect(activeNavItem("/dashboard/breaking/new")?.key).toBe("breaking");
  });

  it("shows live coverage to staff with live, in the sidebar, current on the console and its forms (spec 06 §8)", () => {
    const live = filterNavByPermissions({ isOwner: false, permissions: ["live"] }).find((item) => item.key === "live");
    expect(live).toMatchObject({ href: "/dashboard/live", labelKey: "dashboard.nav.live", group: "content" });
    expect(filterNavByPermissions({ isOwner: false, permissions: ["publish"] }).map((item) => item.key)).not.toContain("live");
    expect(activeNavItem("/dashboard/live/11111111-1111-4111-8111-111111111111/edit")?.key).toBe("live");
  });

  it("marks Settings as the current page on every settings screen", () => {
    expect(activeNavItem("/dashboard/settings/brief")?.key).toBe("settings");
    expect(activeNavItem("/dashboard/settings/identity")?.key).toBe("settings");
    expect(activeNavItem("/dashboard/settings")?.key).toBe("settings");
  });
});

describe("dashboard navigation: Audience (spec 09 §8)", () => {
  it("shows the inbox to staff with any inbox permission, with its badge, current on every message page", () => {
    const keys = (permissions: string[]) => filterNavByPermissions({ isOwner: false, permissions: permissions as never }).map((item) => item.key);
    expect(keys(["messages"])).toContain("inbox");
    expect(keys(["questions"])).toContain("inbox");
    expect(keys(["publish"])).not.toContain("inbox");
    const inbox = filterNavByPermissions({ isOwner: false, permissions: ["messages"] }).find((item) => item.key === "inbox");
    expect(inbox).toMatchObject({ href: "/dashboard/inbox", labelKey: "dashboard.nav.inbox", group: "audience", badge: "inbox" });
    expect(activeNavItem("/dashboard/inbox/messages/11111111-1111-4111-8111-111111111111")?.key).toBe("inbox");
  });

  it("shows reader data to the owner only", () => {
    expect(filterNavByPermissions({ isOwner: true, permissions: [] }).map((item) => item.key)).toContain("readerData");
    expect(filterNavByPermissions({ isOwner: false, permissions: ["messages", "people"] as never }).map((item) => item.key)).not.toContain("readerData");
    expect(activeNavItem("/dashboard/readers/data")?.key).toBe("readerData");
  });

  it("shows Analytics to staff with analytics, in its own group, current on every report tab (spec 11 §2.7)", () => {
    const analytics = filterNavByPermissions({ isOwner: false, permissions: ["analytics"] as never }).find((item) => item.key === "analytics");
    expect(analytics).toMatchObject({ href: "/dashboard/analytics", group: "analytics" });
    expect(filterNavByPermissions({ isOwner: false, permissions: ["followers", "export"] as never }).map((item) => item.key)).not.toContain("analytics");
    expect(activeNavItem("/dashboard/analytics/content/abc")?.key).toBe("analytics");
    expect(activeNavItem("/dashboard/analytics/followers/new")?.key).toBe("analytics");
  });
});
