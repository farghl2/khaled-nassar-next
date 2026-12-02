import { PERMISSIONS, type Permission, type PermissionGroup } from "@/shared/vocabulary/permissions";

/**
 * What each permission means, in the order of the permission matrix (A-USER-04).
 * Synced into the `permission` and `permission_requirement` tables on every deploy.
 * Names reuse the prototype's wording (02-ux-and-prototype/prototype/assets/pages/admin-team.js).
 */
export type PermissionCatalogEntry = {
  key: Permission;
  group: PermissionGroup;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  /** Asks for confirmation when granted. */
  sensitive: boolean;
  /** Direct requirements: turning this permission on turns these on too. */
  requires: readonly Permission[];
  position: number;
};

type Description = Omit<PermissionCatalogEntry, "key" | "group" | "position" | "sensitive" | "requires"> & {
  sensitive?: boolean;
  requires?: readonly Permission[];
};

const DESCRIPTIONS: Record<Permission, Description> = {
  draft: { nameAr: "إنشاء مسودات", nameEn: "Create drafts", descriptionAr: "يكتب مقالات جديدة كمسودات.", descriptionEn: "Write new articles as drafts." },
  editOwn: { nameAr: "تعديل مقالاته", nameEn: "Edit own articles", descriptionAr: "يعدّل المقالات اللي هو كاتبها.", descriptionEn: "Edit articles they wrote.", requires: ["draft"] },
  editOthers: { nameAr: "تعديل مقالات غيره", nameEn: "Edit others' articles", descriptionAr: "يعدّل مقالات أي حد في الفريق.", descriptionEn: "Edit articles written by anyone on the team.", requires: ["editOwn"] },
  publish: { nameAr: "نشر وجدولة", nameEn: "Publish and schedule", descriptionAr: "ينشر المقالات أو يجدولها، من غير مراجعة.", descriptionEn: "Publish or schedule articles without review.", requires: ["editOwn"] },
  breaking: { nameAr: "نشر عاجل", nameEn: "Publish breaking", descriptionAr: "ينشر خبر عاجل ويظهر شريط العاجل.", descriptionEn: "Publish breaking news and show the breaking bar.", requires: ["publish"] },
  delete: { nameAr: "إلغاء نشر وأرشفة وحذف", nameEn: "Unpublish, archive, delete", descriptionAr: "يشيل مقال من الموقع أو يأرشفه أو يحذف الملفات.", descriptionEn: "Take articles off the site, archive them or delete files.", sensitive: true, requires: ["editOwn"] },
  corrections: { nameAr: "التصحيحات", nameEn: "Corrections", descriptionAr: "يضيف تصحيح ظاهر على مقال منشور.", descriptionEn: "Add a visible correction to a published article.", requires: ["editOwn"] },
  translate: { nameAr: "الترجمة", nameEn: "Translations", descriptionAr: "يكتب ويعدّل النسخة الإنجليزية أو العربية.", descriptionEn: "Write and edit the English or Arabic version." },
  longreads: { nameAr: "القراءات الطويلة والسلاسل", nameEn: "Long reads and series", descriptionAr: "يدير التحقيقات الطويلة وأجزاء السلاسل.", descriptionEn: "Manage long-read investigations and series parts." },
  files: { nameAr: "الملفات", nameEn: "Story files", descriptionAr: "يفتح ملفات القضايا ويحدّثها.", descriptionEn: "Open and update story files." },
  taxonomy: { nameAr: "الأقسام والوسوم", nameEn: "Sections and tags", descriptionAr: "يضيف ويرتّب الأقسام، ويعدّل ويدمج الوسوم.", descriptionEn: "Add and order sections; edit and merge tags." },
  brief: { nameAr: "الموجز اليومي", nameEn: "Daily brief", descriptionAr: "يجهّز الموجز اليومي وينشره.", descriptionEn: "Prepare and publish the daily brief." },
  live: { nameAr: "التغطية الحية", nameEn: "Live coverage", descriptionAr: "يضيف تحديثات للتغطية الحية.", descriptionEn: "Post updates to live coverage." },
  media: { nameAr: "مكتبة الوسائط", nameEn: "Media library", descriptionAr: "يرفع الصور والصوت والملفات ويعدّل بياناتها.", descriptionEn: "Upload images, audio and documents and edit their details." },
  viewContent: { nameAr: "عرض كل المحتوى", nameEn: "View all content", descriptionAr: "يشوف كل المقالات والمسودات من غير ما يعدّل.", descriptionEn: "See every article and draft without editing." },
  shareCards: { nameAr: "بطاقات المشاركة", nameEn: "Share cards", descriptionAr: "يجهّز بطاقات المشاركة ونصوص الواتساب.", descriptionEn: "Prepare share cards and WhatsApp texts.", requires: ["viewContent"] },
  messages: { nameAr: "رسائل التواصل", nameEn: "Contact messages", descriptionAr: "يقرا رسائل صفحة التواصل ويرد عليها.", descriptionEn: "Read and answer contact form messages." },
  questions: { nameAr: "أسئلة القراء", nameEn: "Reader questions", descriptionAr: "يقرا أسئلة القراء ويختار اللي ينشر.", descriptionEn: "Read reader questions and pick which to publish." },
  requests: { nameAr: "طلبات التدقيق", nameEn: "Proofreading requests", descriptionAr: "يقرا طلبات التدقيق اللغوي ويتابعها.", descriptionEn: "Read and follow up proofreading requests." },
  worksEdit: { nameAr: "تعديل الأعمال", nameEn: "Edit works", descriptionAr: "يضيف الكتب المدققة ويعدّلها.", descriptionEn: "Add and edit proofread books." },
  reviewsEdit: { nameAr: "تعديل الآراء", nameEn: "Edit reviews", descriptionAr: "يضيف آراء المؤلفين كمسودات.", descriptionEn: "Add authors' reviews as drafts." },
  reviewsShow: { nameAr: "إظهار الآراء في الموقع", nameEn: "Make reviews visible", descriptionAr: "يخلّي الرأي ظاهر في الموقع بعد إذن صاحبه.", descriptionEn: "Show a review on the site after its author agrees.", requires: ["reviewsEdit"] },
  analytics: { nameAr: "عرض التحليلات", nameEn: "View analytics", descriptionAr: "يشوف أرقام الزيارات والقراءة والتقارير.", descriptionEn: "See visits, reading figures and reports." },
  export: { nameAr: "تصدير البيانات", nameEn: "Export data", descriptionAr: "ينزّل التقارير والبيانات كملفات.", descriptionEn: "Download reports and data as files.", requires: ["analytics"] },
  followers: { nameAr: "أعداد المتابعين", nameEn: "Follower counts", descriptionAr: "يسجّل أعداد المتابعين في حسابات التواصل.", descriptionEn: "Record follower counts on social accounts." },
  siteIdentity: { nameAr: "هوية الموقع", nameEn: "Site identity", descriptionAr: "يغيّر الاسم والشعار والألوان.", descriptionEn: "Change the name, logo and colours." },
  siteAbout: { nameAr: "صفحة عن الصحفي", nameEn: "About page", descriptionAr: "يعدّل صفحة «عن خالد» والسيرة.", descriptionEn: "Edit the About page and biography." },
  siteNav: { nameAr: "القائمة والرئيسية", nameEn: "Navigation and home", descriptionAr: "يرتّب القائمة وأقسام الصفحة الرئيسية.", descriptionEn: "Arrange the menu and home page sections." },
  sitePages: { nameAr: "صفحات الموقع", nameEn: "Site pages", descriptionAr: "يعدّل صفحات زي الخصوصية والتواصل.", descriptionEn: "Edit pages such as privacy and contact." },
  siteSeo: { nameAr: "SEO", nameEn: "SEO", descriptionAr: "يغيّر إعدادات محركات البحث، ومنها إخفاء صفحات.", descriptionEn: "Change search engine settings, including hiding pages.", sensitive: true },
  siteSocial: { nameAr: "الحسابات والمشاركة", nameEn: "Social and sharing", descriptionAr: "يعدّل روابط الحسابات وصورة المشاركة.", descriptionEn: "Edit social links and the default share image." },
  siteAi: { nameAr: "زواحف الذكاء الاصطناعي", nameEn: "AI crawlers", descriptionAr: "يسمح أو يمنع أدوات الذكاء الاصطناعي من قراءة الموقع.", descriptionEn: "Allow or block AI tools from reading the site." },
  siteIntegrations: { nameAr: "الربط (Analytics و Search Console)", nameEn: "Integrations (Analytics, Search Console)", descriptionAr: "يربط الموقع بخدمات جوجل ويغيّر مفاتيحها.", descriptionEn: "Connect Google services and change their keys.", sensitive: true },
  adsManage: { nameAr: "إدارة المعلنين والحملات", nameEn: "Manage advertisers and campaigns", descriptionAr: "يضيف المعلنين ويجهّز الحملات.", descriptionEn: "Add advertisers and prepare campaigns." },
  adsApprove: { nameAr: "اعتماد الحملات", nameEn: "Approve campaigns", descriptionAr: "يوافق على تشغيل الحملة في الموقع.", descriptionEn: "Approve a campaign to run on the site.", requires: ["adsManage"] },
  adsReports: { nameAr: "تقارير الإعلانات", nameEn: "Ad reports", descriptionAr: "يشوف تقارير الحملات ويبعت روابطها.", descriptionEn: "See campaign reports and send their links." },
  adsMoney: { nameAr: "الأسعار والمدفوعات", nameEn: "Prices and payments", descriptionAr: "يغيّر الأسعار ويسجّل المدفوعات.", descriptionEn: "Change prices and record payments.", sensitive: true, requires: ["adsReports"] },
  people: { nameAr: "إدارة الفريق والأدوار", nameEn: "Manage team and roles", descriptionAr: "يدير حسابات الفريق والأدوار والصلاحيات.", descriptionEn: "Manage staff accounts, roles and permissions.", sensitive: true },
};

export const PERMISSION_CATALOG: readonly PermissionCatalogEntry[] = Object.entries(PERMISSIONS).flatMap(
  ([group, keys]) => keys.map((key) => ({ key, group: group as PermissionGroup, ...DESCRIPTIONS[key] })),
).map((entry, index) => ({ ...entry, sensitive: entry.sensitive ?? false, requires: entry.requires ?? [], position: index + 1 }));

const BY_KEY = new Map(PERMISSION_CATALOG.map((entry) => [entry.key, entry]));

export function catalogEntry(key: Permission): PermissionCatalogEntry {
  const entry = BY_KEY.get(key);
  if (!entry) throw new Error(`Unknown permission: ${key}`);
  return entry;
}

export const SENSITIVE_PERMISSIONS: ReadonlySet<Permission> = new Set(
  PERMISSION_CATALOG.filter((entry) => entry.sensitive).map((entry) => entry.key),
);
