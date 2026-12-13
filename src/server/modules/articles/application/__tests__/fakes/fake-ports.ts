import type { Actor } from "@/server/platform/permissions/actor";
import type { Permission } from "@/shared/vocabulary/permissions";
import type { ArticleTaxonomy, MediaCheck, MediaGateway, SectionRef, TagRef } from "../../ports/article-ports";

export class FakeTaxonomy implements ArticleTaxonomy {
  sections = new Map<string, SectionRef>([["s-1", { id: "s-1", slug: "local-politics", nameAr: "سياسة محلية", nameEn: "Local politics" }]]);
  tags = new Map<string, TagRef>([
    ["t-1", { id: "t-1", slug: "national-assembly", kind: "organisation", nameAr: "مجلس الأمة", nameEn: "National Assembly", wikidataId: null }],
    ["t-2", { id: "t-2", slug: "housing", kind: "topic", nameAr: "الإسكان", nameEn: "Housing", wikidataId: null }],
  ]);
  merged = new Map<string, string>();

  async findSection(sectionId: string) {
    return this.sections.get(sectionId) ?? null;
  }
  async listSections() {
    return [...this.sections.values()];
  }
  async resolveTags(tagIds: readonly string[]) {
    const tags: TagRef[] = [];
    const missingIds: string[] = [];
    for (const id of tagIds) {
      const tag = this.tags.get(this.merged.get(id) ?? id);
      if (tag) {
        if (!tags.some((t) => t.id === tag.id)) tags.push(tag);
      } else missingIds.push(id);
    }
    return { tags, missingIds };
  }
}

export class FakeMedia implements MediaGateway {
  status = new Map<string, MediaCheck>([
    ["m-ready", { ok: true, warnings: [] }],
    ["m-narrow", { ok: true, warnings: ["FEATURED_IMAGE_TOO_NARROW"] }],
    ["m-processing", { ok: false, reason: "not_ready" }],
    ["m-audio", { ok: false, reason: "wrong_kind" }],
  ]);
  usage: { ownerType: string; ownerId: string; role: string; mediaIds: string[] }[] = [];

  async check(mediaId: string): Promise<MediaCheck> {
    return this.status.get(mediaId) ?? { ok: false, reason: "not_found" };
  }
  async recordUsage(ownerType: string, ownerId: string, role: string, mediaIds: readonly string[]) {
    this.usage.push({ ownerType, ownerId, role, mediaIds: [...mediaIds] });
  }
}

const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  owner: ["viewContent", "draft", "editOwn", "editOthers", "publish", "breaking", "delete", "corrections", "translate", "media", "shareCards"],
  editor: ["viewContent", "draft", "editOwn", "editOthers", "publish", "corrections", "translate", "media"],
  writer: ["draft", "editOwn", "media"],
  social: ["viewContent", "shareCards"],
  analyst: ["analytics"],
  briefer: ["brief"],
};

export function actorFor(role: keyof typeof ROLE_PERMISSIONS, id = `u-${role}`): Actor {
  return {
    id,
    name: role,
    email: `${role}@example.com`,
    roleKey: role,
    roleName: { ar: role, en: role },
    isOwner: role === "owner",
    permissions: new Set(ROLE_PERMISSIONS[role]),
    dashboardLanguage: "ar",
  };
}

export class FakeMediaSummaries {
  rows = new Map<string, import("../../ports/article-ports").MediaSummary>();
  add(id: string, overrides: Partial<import("../../ports/article-ports").MediaSummary> = {}) {
    this.rows.set(id, { id, url: `https://media.example/${id}.jpg`, width: 1600, height: 900, altAr: "بديل", altEn: null, captionAr: null, captionEn: "Caption", credit: "Reuters", dominantColor: null, ...overrides });
  }
  async summaries(ids: readonly string[]) {
    return new Map(ids.flatMap((id) => (this.rows.has(id) ? [[id, this.rows.get(id)!] as const] : [])));
  }
}

export class FakeRedirects {
  rows = new Map<string, string>();
  async find(path: string) {
    return this.rows.get(path) ?? null;
  }
  async add(oldSlug: string, newSlug: string) {
    for (const language of ["ar", "en"]) this.rows.set(`/${language}/articles/${oldSlug}`, `/${language}/articles/${newSlug}`);
  }
  /** Same rule as the redirects module: reserved unless it redirects to this article's current slug. */
  async isReserved(slug: string, currentSlug?: string) {
    const to = this.rows.get(`/ar/articles/${slug}`);
    return Boolean(to) && to !== `/ar/articles/${currentSlug}`;
  }
}

export class FakeStaffNames {
  async names(ids: readonly string[]) {
    return new Map(ids.map((id) => [id, id === "u-owner" ? "Khaled Nassar" : id] as const));
  }
}

export class RecordingRefresh {
  calls: string[][] = [];
  ok = true;
  async refresh(tags: readonly string[]) {
    this.calls.push([...tags]);
    return { ok: this.ok };
  }
}

/** Spec 06's banner, as spec 03 calls it: `calls` are the publishes, `withdrawals` the unpublishes. */
export class RecordingBreaking {
  calls: { articleId: string; language: string; actorId: string | null }[] = [];
  withdrawals: { articleId: string; language: string; actorId: string | null }[] = [];
  async published(input: { articleId: string; language: "ar" | "en"; actorId: string | null }) {
    this.calls.push(input);
  }
  async withdrawn(input: { articleId: string; language: "ar" | "en"; actorId: string | null }) {
    this.withdrawals.push(input);
  }
}
