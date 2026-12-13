import type { Actor } from "@/server/platform/permissions/actor";
import { MovableClock, PassThroughTransactionRunner, RecordingAuditLog, RecordingPageRevalidator, SequentialIds } from "@/server/platform/testing/fakes";
import { ALL_PERMISSIONS, type Permission } from "@/shared/vocabulary/permissions";
import { GetLeadStoryPins } from "../get-lead-story-pins.use-case";
import { GetPublicLeadStory } from "../get-public-lead-story.use-case";
import { PinLeadStory } from "../pin-lead-story.use-case";
import { RemoveLeadStoryPin } from "../remove-lead-story-pin.use-case";
import { SearchLeadStoryArticles } from "../search-lead-story-articles.use-case";
import { BreakingViews } from "../breaking-views";
import { ChangeBreaking } from "../change-breaking.use-case";
import { EndBreakingForArticle } from "../end-breaking-for-article.use-case";
import { GetCurrentBreaking } from "../get-current-breaking.use-case";
import { GetPublicBreaking } from "../get-public-breaking.use-case";
import { HideBreaking } from "../hide-breaking.use-case";
import { ListBreakingHistory } from "../list-breaking-history.use-case";
import { SearchBreakingArticles } from "../search-breaking-articles.use-case";
import { ShowBreaking } from "../show-breaking.use-case";
import { StartBreakingFromArticle } from "../start-breaking-from-article.use-case";
import {
  FakeLiveCoverages,
  FakePublishedArticles,
  FakeStaffNames,
  InMemoryBreakingAlertRepository,
  InMemoryHomePinRepository,
  RecordingBreakingNotifications,
  RecordingFailures,
} from "./fakes/in-memory-live";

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

/** Breaking articles, a news article, and a live coverage per language, all uuids. */
export const BREAKING_AR = "01950000-0000-7000-8000-0000000000b1";
export const BREAKING_BOTH = "01950000-0000-7000-8000-0000000000b2";
export const NEWS_AR = "01950000-0000-7000-8000-0000000000b3";
export const COVERAGE_AR = "01950000-0000-7000-8000-0000000000c1";
export const COVERAGE_ENDED = "01950000-0000-7000-8000-0000000000c2";
export const COVERAGE_EN = "01950000-0000-7000-8000-0000000000c3";

/** Everything a breaking use case needs, with fakes. Staff `u-owner` and `u-breaking` have names. */
export function breakingKit() {
  const alerts = new InMemoryBreakingAlertRepository();
  const articles = new FakePublishedArticles();
  articles.add(BREAKING_AR, ["ar"], new Date("2026-12-13T08:00:00Z"), "breaking");
  articles.add(BREAKING_BOTH, ["ar", "en"], new Date("2026-12-13T08:30:00Z"), "breaking");
  articles.add(NEWS_AR, ["ar"], new Date("2026-12-13T08:45:00Z"), "news");
  const coverages = new FakeLiveCoverages();
  coverages.add({ id: COVERAGE_AR, slug: "council-session", title: "جلسة مجلس الوزراء", language: "ar", status: "live" });
  coverages.add({ id: COVERAGE_ENDED, slug: "old-session", title: "جلسة خلصت", language: "ar", status: "ended" });
  coverages.add({ id: COVERAGE_EN, slug: "council-session-en", title: "Council session", language: "en", status: "live" });
  const staffNames = new FakeStaffNames({ "u-owner": "Khaled", "u-breaking": "Reporter" });
  const views = new BreakingViews(articles, coverages, staffNames);
  const notifications = new RecordingBreakingNotifications();
  const failures = new RecordingFailures();
  const audit = new RecordingAuditLog();
  const tx = new PassThroughTransactionRunner();
  const ids = new SequentialIds();
  const clock = new MovableClock(NOW);
  return {
    alerts,
    articles,
    coverages,
    notifications,
    failures,
    audit,
    clock,
    start: new StartBreakingFromArticle(alerts, notifications, failures, audit, tx, ids, clock),
    end: new EndBreakingForArticle(alerts, failures, audit, tx, clock),
    show: new ShowBreaking(alerts, articles, coverages, views, audit, tx, ids, clock),
    change: new ChangeBreaking(alerts, coverages, views, audit, tx, clock),
    hide: new HideBreaking(alerts, views, audit, tx, clock),
    current: new GetCurrentBreaking(alerts, views, clock),
    history: new ListBreakingHistory(alerts, views, clock),
    getPublic: new GetPublicBreaking(alerts, views, clock),
    searchArticles: new SearchBreakingArticles(articles),
  };
}

export type BreakingKit = ReturnType<typeof breakingKit>;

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
export const breakingReporter = actorWith(["breaking", "publish"], "u-breaking");
