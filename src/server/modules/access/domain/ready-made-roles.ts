import { ALL_PERMISSIONS, PERMISSIONS, type Permission } from "@/shared/vocabulary/permissions";

/**
 * The owner role and the six ready-made roles (A-USER-03, spec 01 §3.4).
 * Ready-made roles are seeded once as a starting point; the owner can then edit or delete them.
 */
export type RoleDefinition = {
  key: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  isFixed: boolean;
  permissions: readonly Permission[];
};

export const OWNER_ROLE: RoleDefinition = {
  key: "owner",
  nameAr: "سوبر أدمن",
  nameEn: "Super admin",
  descriptionAr: "يقدر يسوي كل شي، ومنها حسابات الفريق والإعدادات. فيه سوبر أدمن واحد بس.",
  descriptionEn: "Can do everything, including staff accounts and settings. There is exactly one.",
  isFixed: true,
  permissions: ALL_PERMISSIONS,
};

export const READY_MADE_ROLES: readonly RoleDefinition[] = [
  {
    key: "editor",
    nameAr: "محرر",
    nameEn: "Editor",
    descriptionAr: "كل المحتوى: يكتب ويعدّل شغل الكل وينشر وينشر عاجل، والرسائل وأسئلة القراء، ويشوف التحليلات. ما يقدر يغيّر الإعدادات أو الفريق.",
    descriptionEn: "All content: writes, edits anyone's work, publishes and posts breaking news; handles messages and reader questions; sees analytics. No settings, no team.",
    isFixed: false,
    permissions: [...PERMISSIONS.content, ...PERMISSIONS.audience, "analytics", "followers"],
  },
  {
    key: "writer",
    nameAr: "كاتب",
    nameEn: "Writer",
    descriptionAr: "يكتب ويعدّل مسوداته ويرفع وسائط ويرسلها للمراجعة. ما يقدر ينشر أو يعدّل شغل غيره.",
    descriptionEn: "Writes and edits own drafts, uploads media, submits for review. Can't publish or edit others' work.",
    isFixed: false,
    permissions: ["draft", "editOwn", "media"],
  },
  {
    key: "social",
    nameAr: "سوشيال ميديا",
    nameEn: "Social media",
    descriptionAr: "يشوف كل المحتوى ويجهّز بطاقات المشاركة ونصوص الواتساب ويسجّل المتابعين ويشوف التحليلات. ما يعدّل المقالات.",
    descriptionEn: "Sees all content, prepares share cards and WhatsApp texts, records follower counts, sees analytics. Can't edit articles.",
    isFixed: false,
    permissions: ["viewContent", "shareCards", "followers", "analytics"],
  },
  {
    key: "analyst",
    nameAr: "محلل بيانات",
    nameEn: "Analyst",
    descriptionAr: "يشوف التحليلات والتقارير وينزّلها بس.",
    descriptionEn: "Sees and downloads analytics and reports only.",
    isFixed: false,
    permissions: ["analytics", "export"],
  },
  {
    key: "proof",
    nameAr: "مساعد تدقيق",
    nameEn: "Proofreading assistant",
    descriptionAr: "يدير الأعمال المدققة والآراء كمسودات ويقرا طلبات التدقيق. إظهار الرأي في الموقع يبقى للسوبر أدمن.",
    descriptionEn: "Manages proofread works and reviews as drafts and reads proofreading requests. Making a review visible stays with the owner.",
    isFixed: false,
    permissions: ["worksEdit", "reviewsEdit", "requests"],
  },
  {
    key: "ads",
    nameAr: "مبيعات الإعلانات",
    nameEn: "Ad sales",
    descriptionAr: "يدير المعلنين والحملات ويشوف تقارير الإعلانات. اعتماد الحملة يبقى للسوبر أدمن. ما يعدّل المحتوى.",
    descriptionEn: "Manages advertisers and campaigns and sees ad reports. Approving a campaign stays with the owner. No content editing.",
    isFixed: false,
    permissions: ["adsManage", "adsReports"],
  },
];

/**
 * A permission added to a ready-made role after that role was first seeded. Ready-made roles are seeded
 * once and then belong to the owner, so a new permission reaches an existing database only through a
 * one-time grant, and only when the role still looks like the original (it holds `onlyIfRoleHas`).
 */
export type OneTimeGrant = {
  key: string;
  roleKey: string;
  permission: Permission;
  onlyIfRoleHas: Permission;
};

export const ONE_TIME_GRANTS: readonly OneTimeGrant[] = [
  // Spec 04 §2.1: sections and tags belong to the Editor, like the rest of Content.
  { key: "taxonomy-to-editor", roleKey: "editor", permission: "taxonomy", onlyIfRoleHas: "editOthers" },
];
