import type { Actor } from "@/server/platform/permissions/actor";
import { MovableClock, PassThroughTransactionRunner, RecordingAuditLog, RecordingPageRevalidator } from "@/server/platform/testing/fakes";
import { ALL_PERMISSIONS, type Permission } from "@/shared/vocabulary/permissions";
import { GetLeadStoryPins } from "../get-lead-story-pins.use-case";
import { GetPublicLeadStory } from "../get-public-lead-story.use-case";
import { PinLeadStory } from "../pin-lead-story.use-case";
import { RemoveLeadStoryPin } from "../remove-lead-story-pin.use-case";
import { SearchLeadStoryArticles } from "../search-lead-story-articles.use-case";
import { FakePublishedArticles, InMemoryHomePinRepository } from "./fakes/in-memory-live";

/** 12:00 on 13 December 2026, Kuwait time. */
export const NOW = new Date("2026-12-13T09:00:00Z");
export const HOUR = 60 * 60 * 1000;
export const hoursFromNow = (hours: number) => new Date(NOW.getTime() + hours * HOUR);

/** Article ids are uuids, as the contracts want. */
export const OLDER = "01950000-0000-7000-8000-0000000000a1";
export const NEWER = "01950000-0000-7000-8000-0000000000a2";
export const ENGLISH_ONLY = "01950000-0000-7000-8000-0000000000a3";

/** Everything a lead-story use case needs, with fakes: two Arabic articles and one English one. */
export function liveKit() {
  const pins = new InMemoryHomePinRepository();
  const articles = new FakePublishedArticles();
  articles.add(OLDER, ["ar", "en"], new Date("2026-12-12T08:00:00Z"));
  articles.add(NEWER, ["ar"], new Date("2026-12-12T09:00:00Z"));
  articles.add(ENGLISH_ONLY, ["en"], new Date("2026-12-12T10:00:00Z"));
  const pages = new RecordingPageRevalidator();
  const audit = new RecordingAuditLog();
  const tx = new PassThroughTransactionRunner();
  const clock = new MovableClock(NOW);
  return {
    pins,
    articles,
    pages,
    audit,
    tx,
    clock,
    getPins: new GetLeadStoryPins(pins, articles, clock),
    pin: new PinLeadStory(pins, articles, pages, audit, tx, clock),
    remove: new RemoveLeadStoryPin(pins, pages, audit, tx),
    getPublic: new GetPublicLeadStory(pins, articles, clock),
    search: new SearchLeadStoryArticles(articles),
  };
}

export type LiveKit = ReturnType<typeof liveKit>;

export function actorWith(permissions: readonly Permission[], id = "u-nav"): Actor {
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
export const navEditor = actorWith(["siteNav"], "u-nav");
export const writer = actorWith(["draft", "editOwn"], "u-writer");
