import { Images, LayoutDashboard, Shield, UserCog, type LucideIcon } from "lucide-react";
import type { CurrentActorDto } from "@/shared/contracts/auth.contract";
import type { Permission } from "@/shared/vocabulary/permissions";

export type DashboardNavItem = {
  key: string;
  href: string;
  labelKey: "dashboard.nav.home" | "dashboard.nav.media" | "dashboard.nav.roles" | "dashboard.nav.account";
  icon: LucideIcon;
  /** Visible when the actor holds any of these permissions (omit for always visible). */
  anyPermission?: readonly Permission[];
};

export const DASHBOARD_NAV_ITEMS: readonly DashboardNavItem[] = [
  { key: "home", href: "/dashboard", labelKey: "dashboard.nav.home", icon: LayoutDashboard },
  { key: "media", href: "/dashboard/media", labelKey: "dashboard.nav.media", icon: Images, anyPermission: ["media"] },
  { key: "roles", href: "/dashboard/roles", labelKey: "dashboard.nav.roles", icon: Shield, anyPermission: ["people"] },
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
