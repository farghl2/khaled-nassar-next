import { Images, LayoutDashboard, Shield, Upload, UserCog, Users, type LucideIcon } from "lucide-react";
import type { CurrentActorDto } from "@/shared/contracts/auth.contract";
import type { Permission } from "@/shared/vocabulary/permissions";

export type DashboardNavGroup = "overview" | "content" | "people";

export type DashboardNavItem = {
  key: string;
  href: string;
  labelKey:
    | "dashboard.nav.home"
    | "dashboard.nav.media"
    | "dashboard.nav.upload"
    | "dashboard.nav.team"
    | "dashboard.nav.roles"
    | "dashboard.nav.account";
  icon: LucideIcon;
  /** Sidebar group; items without one (My account) live in the account menu instead. */
  group?: DashboardNavGroup;
  /** Shown in the phone's bottom bar (at most four; the rest are under "More"). */
  inBottomBar?: boolean;
  /** The main action of the bottom bar, shown in the accent colour. */
  highlighted?: boolean;
  /** Visible when the actor holds any of these permissions (omit for always visible). */
  anyPermission?: readonly Permission[];
};

export const DASHBOARD_NAV_GROUPS: readonly DashboardNavGroup[] = ["overview", "content", "people"];

/** One list for the sidebar, the phone's bottom bar and "More". New modules add their entries here. */
export const DASHBOARD_NAV_ITEMS: readonly DashboardNavItem[] = [
  { key: "home", href: "/dashboard", labelKey: "dashboard.nav.home", icon: LayoutDashboard, group: "overview", inBottomBar: true },
  { key: "media", href: "/dashboard/media", labelKey: "dashboard.nav.media", icon: Images, group: "content", inBottomBar: true, anyPermission: ["media"] },
  {
    key: "upload",
    href: "/dashboard/media/new",
    labelKey: "dashboard.nav.upload",
    icon: Upload,
    group: "content",
    inBottomBar: true,
    highlighted: true,
    anyPermission: ["media"],
  },
  { key: "team", href: "/dashboard/team", labelKey: "dashboard.nav.team", icon: Users, group: "people", anyPermission: ["people"] },
  { key: "roles", href: "/dashboard/roles", labelKey: "dashboard.nav.roles", icon: Shield, group: "people", anyPermission: ["people"] },
  { key: "account", href: "/dashboard/account", labelKey: "dashboard.nav.account", icon: UserCog },
];

export function filterNavByPermissions(
  actor: Pick<CurrentActorDto, "isOwner" | "permissions"> | undefined,
  items: readonly DashboardNavItem[] = DASHBOARD_NAV_ITEMS,
): DashboardNavItem[] {
  if (!actor) return [];
  return items.filter((item) => {
    if (!item.anyPermission || item.anyPermission.length === 0) return true;
    if (actor.isOwner) return true;
    return item.anyPermission.some((perm) => actor.permissions.includes(perm));
  });
}

/** The item for the current page: the one whose address matches the longest part of the path. */
export function activeNavItem(pathname: string, items: readonly DashboardNavItem[] = DASHBOARD_NAV_ITEMS): DashboardNavItem | undefined {
  return items
    .filter((item) => pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
