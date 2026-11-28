/**
 * Staff permission keys, mirrored from the backend permission catalog
 * (khaled-nassar-docs/04-data-model/01-people-and-access.md). The UI uses them only to hide;
 * the server checks every request.
 */
export const PERMISSIONS = {
  content: ["draft", "editOwn", "editOthers", "publish", "breaking", "delete", "corrections", "translate", "longreads", "files", "brief", "live", "media"],
  audience: ["messages", "questions", "requests"],
  works: ["worksEdit", "reviewsEdit", "reviewsShow"],
  analytics: ["analytics", "export"],
  site: ["siteIdentity", "siteAbout", "siteNav", "sitePages", "siteSeo", "siteSocial", "siteAi", "siteIntegrations"],
  ads: ["adsManage", "adsApprove", "adsReports", "adsMoney"],
  people: ["people"],
} as const satisfies Record<string, readonly string[]>;

export type PermissionGroup = keyof typeof PERMISSIONS;
export type Permission = (typeof PERMISSIONS)[PermissionGroup][number];
