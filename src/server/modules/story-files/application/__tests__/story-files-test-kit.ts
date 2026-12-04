import type { Actor } from "@/server/platform/permissions/actor";
import { MovableClock, PassThroughTransactionRunner, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { ALL_PERMISSIONS, type Permission } from "@/shared/vocabulary/permissions";
import { AfterFileChange } from "../after-file-change";
import { StoryFileReader } from "../story-file-reader";
import { StoryFileEditor } from "../story-file-support";
import {
  FakeLinkedArticles,
  FakeStoryFileMedia,
  InMemoryKeyQuestionRepository,
  InMemoryStoryFileRedirects,
  InMemoryStoryFileRepository,
  InMemoryTimelineEventRepository,
  RecordingRefresh,
  RecordingSearchEngines,
} from "./fakes/in-memory-story-files";

export const SITE_URL = "https://site.test";

/** Everything a story-files use case needs, with fakes. */
export function storyFilesKit() {
  const files = new InMemoryStoryFileRepository();
  const events = new InMemoryTimelineEventRepository();
  const questions = new InMemoryKeyQuestionRepository();
  const media = new FakeStoryFileMedia();
  const redirects = new InMemoryStoryFileRedirects();
  const articles = new FakeLinkedArticles();
  const refresh = new RecordingRefresh();
  const search = new RecordingSearchEngines();
  const audit = new RecordingAuditLog();
  const tx = new PassThroughTransactionRunner();
  const clock = new MovableClock(new Date("2026-12-04T10:00:00Z"));
  const ids = new SequentialIds();
  const reader = new StoryFileReader(events, articles);
  const editor = new StoryFileEditor(reader, questions, media);
  const after = new AfterFileChange(files, refresh, search, audit, clock, SITE_URL);
  return { files, events, questions, media, redirects, articles, refresh, search, audit, tx, clock, ids, reader, editor, after };
}

export type StoryFilesKit = ReturnType<typeof storyFilesKit>;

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
export const editor = actorWith(["files", "draft", "editOwn", "editOthers"]);
export const writer = actorWith(["draft", "editOwn"], "u-writer");
