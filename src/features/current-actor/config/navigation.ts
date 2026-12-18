import { BookOpenCheck, ChartColumn, DatabaseZap, FolderOpen, Inbox, Radio, Settings, Siren, Sunrise, FolderTree, Images, LayoutDashboard, ListChecks, Newspaper, Shield, Tags, Upload, UserCog, Users, Zap, type LucideIcon } from "lucide-react";
import type { CurrentActorDto } from "@/shared/contracts/auth.contract";
import { PERMISSIONS, type Permission } from "@/shared/vocabulary/permissions";

export type DashboardNavGroup = "overview" | "content" | "audience" | "analytics" | "people" | "site";

export type DashboardNavItem = {
  key: string;
  href: string;
  labelKey:
    | "dashboard.nav.home"
    | "dashboard.nav.articles"
    | "dashboard.nav.quickPublish"
    | "dashboard.nav.breaking"
    | "dashboard.nav.live"
    | "dashboard.nav.checklist"
    | "dashboard.nav.sections"
    | "dashboard.nav.tags"
    | "dashboard.nav.files"
    | "dashboard.nav.works"
    | "dashboard.nav.brief"
    | "dashboard.nav.media"
    | "dashboard.nav.upload"
    | "dashboard.nav.team"
    | "dashboard.nav.roles"
    | "dashboard.nav.settings"
    | "dashboard.nav.account"
    | "dashboard.nav.inbox"
    | "dashboard.nav.readerData"
    | "dashboard.nav.analytics";
  icon: LucideIcon;
  /** Sidebar group; items without one (My account) live in the account menu instead. */
  group?: DashboardNavGroup;
  /** Shown in the phone's bottom bar (at most four; the rest are under "More"). */
  inBottomBar?: boolean;
  /** The main action of the bottom bar, shown in the accent colour. */
  highlighted?: boolean;
  /** Visible when the actor holds any of these permissions (omit for always visible). */
  anyPermission?: readonly Permission[];
  /** Only the owner (super admin) sees it, e.g. the publishing checklist questions. */
  ownerOnly?: boolean;
  /** A live count beside the label (spec 09 §8: the inbox's unread messages). */
  badge?: "inbox";
};

export const DASHBOARD_NAV_GROUPS: readonly DashboardNavGroup[] = ["overview", "content", "audience", "analytics", "people", "site"];

/** One list for the sidebar, the phone's bottom bar and "More". New modules add their entries here. */
export const DASHBOARD_NAV_ITEMS: readonly DashboardNavItem[] = [
  { key: "home", href: "/dashboard", labelKey: "dashboard.nav.home", icon: LayoutDashboard, group: "overview", inBottomBar: true },
  {
    key: "articles",
    href: "/dashboard/articles",
    labelKey: "dashboard.nav.articles",
    icon: Newspaper,
    group: "content",
    inBottomBar: true,
    anyPermission: ["viewContent", "draft", "editOwn", "editOthers", "publish"],
  },
  {
    key: "quickPublish",
    href: "/dashboard/articles/quick",
    labelKey: "dashboard.nav.quickPublish",
    icon: Zap,
    group: "content",
    inBottomBar: true,
    highlighted: true,
    anyPermission: ["breaking"],
  },
  // The breaking banner screen (spec 06 §8.1): sidebar only; the bottom bar's Breaking entry stays quick publish.
  { key: "breaking", href: "/dashboard/breaking", labelKey: "dashboard.nav.breaking", icon: Siren, group: "content", anyPermission: ["breaking"] },
  // Live coverage (spec 06 §8.1): sidebar; the console is phone-first.
  { key: "live", href: "/dashboard/live", labelKey: "dashboard.nav.live", icon: Radio, group: "content", anyPermission: ["live"] },
  // The daily brief (spec 06 §8.1): in the phone's bottom bar, before Media, for the journalist's morning (F-J08).
  { key: "brief", href: "/dashboard/brief", labelKey: "dashboard.nav.brief", icon: Sunrise, group: "content", inBottomBar: true, anyPermission: ["brief"] },
  { key: "media", href: "/dashboard/media", labelKey: "dashboard.nav.media", icon: Images, group: "content", inBottomBar: true, anyPermission: ["media"] },
  { key: "upload", href: "/dashboard/media/new", labelKey: "dashboard.nav.upload", icon: Upload, group: "content", anyPermission: ["media"] },
  { key: "files", href: "/dashboard/files", labelKey: "dashboard.nav.files", icon: FolderOpen, group: "content", anyPermission: ["files"] },
  // Spec 10 §8: proofread works and reviews, one screen with two tabs.
  { key: "works", href: "/dashboard/works", labelKey: "dashboard.nav.works", icon: BookOpenCheck, group: "content", anyPermission: ["worksEdit", "reviewsEdit", "reviewsShow"] },
  { key: "sections", href: "/dashboard/sections", labelKey: "dashboard.nav.sections", icon: FolderTree, group: "content", anyPermission: ["taxonomy"] },
  { key: "tags", href: "/dashboard/tags", labelKey: "dashboard.nav.tags", icon: Tags, group: "content", anyPermission: ["taxonomy"] },
  { key: "checklist", href: "/dashboard/articles/checklist", labelKey: "dashboard.nav.checklist", icon: ListChecks, group: "content", ownerOnly: true },
  // Spec 09 §8: the shared inbox (messages now; reader questions and proofreading requests later) and reader data (owner).
  { key: "inbox", href: "/dashboard/inbox", labelKey: "dashboard.nav.inbox", icon: Inbox, group: "audience", anyPermission: ["messages", "questions", "requests"], badge: "inbox" },
  { key: "readerData", href: "/dashboard/readers/data", labelKey: "dashboard.nav.readerData", icon: DatabaseZap, group: "audience", ownerOnly: true },
  // Spec 11 §2.7: one entry; its tabs (traffic, content, real time, followers…) are inside the area.
  { key: "analytics", href: "/dashboard/analytics", labelKey: "dashboard.nav.analytics", icon: ChartColumn, group: "analytics", anyPermission: ["analytics"] },
  { key: "team", href: "/dashboard/team", labelKey: "dashboard.nav.team", icon: Users, group: "people", anyPermission: ["people"] },
  { key: "roles", href: "/dashboard/roles", labelKey: "dashboard.nav.roles", icon: Shield, group: "people", anyPermission: ["people"] },
  // "brief" opens Settings for its one screen, the daily brief's usual time (spec 06 §2.11).
  { key: "settings", href: "/dashboard/settings", labelKey: "dashboard.nav.settings", icon: Settings, group: "site", anyPermission: [...PERMISSIONS.site, "brief"] },
  { key: "account", href: "/dashboard/account", labelKey: "dashboard.nav.account", icon: UserCog },
];

export function filterNavByPermissions(
  actor: Pick<CurrentActorDto, "isOwner" | "permissions"> | undefined,
  items: readonly DashboardNavItem[] = DASHBOARD_NAV_ITEMS,
): DashboardNavItem[] {
  if (!actor) return [];
  return items.filter((item) => {
    if (item.ownerOnly) return actor.isOwner;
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
