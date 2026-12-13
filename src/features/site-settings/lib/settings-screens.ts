import { BarChart3, Bot, FileText, History, Menu, Palette, Search, Share2, Sunrise, UserRound, type LucideIcon } from "lucide-react";
import type { CurrentActorDto } from "@/shared/contracts/auth.contract";
import { PERMISSIONS, type Permission } from "@/shared/vocabulary/permissions";

/**
 * The settings screens that exist, in hub order. A later slice adds a screen by adding a row here
 * (its group must also be in the server registry, spec 08 §3.1).
 */
export type SettingsScreen = {
  /** Also the URL segment, with `_` written as `-` (`ai_crawlers` → /dashboard/settings/ai-crawlers). */
  key: "identity" | "about" | "navigation" | "social" | "seo" | "pages" | "ai_crawlers" | "integrations" | "brief" | "history";
  href: string;
  /** The settings groups the screen edits (Navigation edits the menu and the home blocks); none for Pages and History, which are always listed. */
  groups: readonly string[];
  icon: LucideIcon;
  /** null: any Site permission (the history shows only the groups the actor can edit). */
  permission: Permission | null;
};

export const SETTINGS_SCREENS: readonly SettingsScreen[] = [
  { key: "identity", href: "/dashboard/settings/identity", groups: ["identity"], icon: Palette, permission: "siteIdentity" },
  { key: "about", href: "/dashboard/settings/about", groups: ["about"], icon: UserRound, permission: "siteAbout" },
  { key: "navigation", href: "/dashboard/settings/navigation", groups: ["menu", "home"], icon: Menu, permission: "siteNav" },
  { key: "social", href: "/dashboard/settings/social", groups: ["social"], icon: Share2, permission: "siteSocial" },
  { key: "seo", href: "/dashboard/settings/seo", groups: ["seo"], icon: Search, permission: "siteSeo" },
  { key: "pages", href: "/dashboard/settings/pages", groups: [], icon: FileText, permission: "sitePages" },
  { key: "ai_crawlers", href: "/dashboard/settings/ai-crawlers", groups: ["ai_crawlers"], icon: Bot, permission: "siteAi" },
  { key: "integrations", href: "/dashboard/settings/integrations", groups: ["integrations"], icon: BarChart3, permission: "siteIntegrations" },
  // The daily brief's usual time (spec 06 §2.11): the brief permission, not a Site one.
  { key: "brief", href: "/dashboard/settings/brief", groups: ["brief"], icon: Sunrise, permission: "brief" },
  { key: "history", href: "/dashboard/settings/history", groups: [], icon: History, permission: null },
];

/** Other dashboard screens the hub links to, when the actor may use them (spec 08 §8.1). */
export const SETTINGS_ELSEWHERE = [
  { key: "team", href: "/dashboard/team", permission: "people" as Permission, ownerOnly: false },
  { key: "checklist", href: "/dashboard/articles/checklist", permission: null, ownerOnly: true },
] as const;

type ActorAccess = Pick<CurrentActorDto, "isOwner" | "permissions">;

/** Permissions that open at least one settings screen: the Site ones, and "brief" for the daily brief's screen. */
const SETTINGS_PERMISSIONS: readonly Permission[] = [...PERMISSIONS.site, "brief"];

/** May open Settings (the hub and the history): any permission of a settings screen. */
export function hasAnySitePermission(actor: ActorAccess | undefined): boolean {
  if (!actor) return false;
  return actor.isOwner || SETTINGS_PERMISSIONS.some((permission) => actor.permissions.includes(permission));
}

export function canOpenScreen(actor: ActorAccess | undefined, screen: Pick<SettingsScreen, "permission">): boolean {
  if (!actor) return false;
  if (screen.permission === null) return hasAnySitePermission(actor);
  return actor.isOwner || actor.permissions.includes(screen.permission);
}
