import type { Actor } from "@/server/platform/permissions/actor";
import { MovableClock, PassThroughTransactionRunner, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { ALL_PERMISSIONS, type Permission } from "@/shared/vocabulary/permissions";
import { AfterBriefChange } from "../brief-support";
import { BriefViews } from "../brief-views";
import { PublishDueBriefs } from "../publish-due-briefs.use-case";
import {
  FakeBriefChecklist,
  FakeBriefMedia,
  FakePublishedArticles,
  FixedBriefSettings,
  InMemoryBriefRepository,
  RecordingReaderNotifications,
  RecordingRefresh,
  RecordingSearchEngines,
} from "./fakes/in-memory-brief";

export const SITE_URL = "https://site.test";
/** 18:00 on 1 December 2026, Kuwait time: the evening before the 2 December brief. */
export const NOW = new Date("2026-12-01T15:00:00Z");

/** Everything a brief use case needs, with fakes. */
export function briefKit() {
  const briefs = new InMemoryBriefRepository();
  const articles = new FakePublishedArticles();
  const checklist = new FakeBriefChecklist();
  const media = new FakeBriefMedia();
  const refresh = new RecordingRefresh();
  const search = new RecordingSearchEngines();
  const readers = new RecordingReaderNotifications();
  const settings = new FixedBriefSettings();
  const audit = new RecordingAuditLog();
  const tx = new PassThroughTransactionRunner();
  const clock = new MovableClock(NOW);
  const ids = new SequentialIds();
  const views = new BriefViews(articles, media, SITE_URL);
  const after = new AfterBriefChange(refresh, search, readers, SITE_URL);
  const publishDue = new PublishDueBriefs(briefs, after, audit, tx, clock);
  return { briefs, articles, checklist, media, refresh, search, readers, settings, audit, tx, clock, ids, views, after, publishDue };
}

export type BriefKit = ReturnType<typeof briefKit>;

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
export const briefEditor = actorWith(["brief"], "u-brief");
export const writer = actorWith(["draft", "editOwn"], "u-writer");

export const item = (n: number, articleId?: string) => ({ whatHappened: `What happened ${n}`, whyItMatters: `Why it matters ${n}`, ...(articleId ? { articleId } : {}) });
export const items = (count: number) => Array.from({ length: count }, (_, index) => item(index + 1));
