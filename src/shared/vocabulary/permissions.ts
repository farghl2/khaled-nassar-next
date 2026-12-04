/**
 * Shared vocabulary: words the frontend and every server layer use. Plain constants and type guards, no imports.
 *
 * Staff permission keys, grouped as in the permission matrix (A-USER-04).
 * The server's catalog (src/server/modules/access/domain/permission-catalog.ts) describes each key;
 * the frontend uses these keys only to hide what a person can't use. The server checks every request.
 */
export const PERMISSIONS = {
  content: [
    "draft",
    "editOwn",
    "editOthers",
    "publish",
    "breaking",
    "delete",
    "corrections",
    "translate",
    "longreads",
    "files",
    "taxonomy",
    "brief",
    "live",
    "media",
    "viewContent",
    "shareCards",
  ],
  audience: ["messages", "questions", "requests"],
  works: ["worksEdit", "reviewsEdit", "reviewsShow"],
  analytics: ["analytics", "export", "followers"],
  site: ["siteIdentity", "siteAbout", "siteNav", "sitePages", "siteSeo", "siteSocial", "siteAi", "siteIntegrations"],
  ads: ["adsManage", "adsApprove", "adsReports", "adsMoney"],
  people: ["people"],
} as const satisfies Record<string, readonly string[]>;

export type PermissionGroup = keyof typeof PERMISSIONS;
export type Permission = (typeof PERMISSIONS)[PermissionGroup][number];

export const ALL_PERMISSIONS: readonly Permission[] = Object.values(PERMISSIONS).flat();

export function isPermission(value: string): value is Permission {
  return (ALL_PERMISSIONS as readonly string[]).includes(value);
}
