import type { Actor } from "@/server/platform/permissions/actor";
import { MovableClock, PassThroughTransactionRunner, RecordingAuditLog, RecordingPageRevalidator, SequentialIds } from "@/server/platform/testing/fakes";
import { ALL_PERMISSIONS, type Permission } from "@/shared/vocabulary/permissions";
import {
  InMemoryArticleTaxonomyUsage,
  InMemorySectionRepository,
  InMemorySlugRedirects,
  InMemoryTagRepository,
} from "./fakes/in-memory-taxonomy";

/** Everything a taxonomy use case needs, with fakes, plus actors with different permissions. */
export function taxonomyKit() {
  return {
    sections: new InMemorySectionRepository(),
    tags: new InMemoryTagRepository(),
    usage: new InMemoryArticleTaxonomyUsage(),
    redirects: new InMemorySlugRedirects(),
    audit: new RecordingAuditLog(),
    tx: new PassThroughTransactionRunner(),
    pages: new RecordingPageRevalidator(),
    clock: new MovableClock(new Date("2026-12-02T10:00:00Z")),
    ids: new SequentialIds(),
  };
}

export type TaxonomyKit = ReturnType<typeof taxonomyKit>;

export function actorWith(permissions: readonly Permission[], id = "u-editor"): Actor {
  return {
    id,
    name: "Test",
    email: "test@example.com",
    roleKey: "editor",
    roleName: { ar: "محرر", en: "Editor" },
    isOwner: false,
    permissions: new Set(permissions),
    dashboardLanguage: "ar",
  };
}

export const owner = actorWith(ALL_PERMISSIONS, "u-owner");
export const editor = actorWith(["taxonomy", "draft", "editOwn", "editOthers"]);
export const writer = actorWith(["draft", "editOwn"], "u-writer");
export const analyst = actorWith(["analytics"], "u-analyst");
