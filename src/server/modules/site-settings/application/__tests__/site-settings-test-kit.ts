import type { Actor } from "@/server/platform/permissions/actor";
import { MovableClock, PassThroughTransactionRunner, RecordingAuditLog, RecordingPageRevalidator, SequentialIds } from "@/server/platform/testing/fakes";
import { ALL_PERMISSIONS, type Permission } from "@/shared/vocabulary/permissions";
import { GetSettingsHistoryEntry, ListSettingsHistory, RestoreSettingsChange } from "../history.use-cases";
import { SettingsReader } from "../settings-reader";
import { GetSettingsGroup, ListSettingsGroups, SaveSettingsGroup } from "../settings.use-cases";
import { SettingsWriter } from "../settings-writer";
import { FakeSettingsMedia, FakeSettingsTargets, FakeStaffNames, InMemorySettingChanges, InMemorySettingsRepository } from "./fakes/in-memory-site-settings";

/** Everything a site-settings use case needs, with fakes. */
export function siteSettingsKit() {
  const settings = new InMemorySettingsRepository();
  const changes = new InMemorySettingChanges();
  const media = new FakeSettingsMedia();
  const targets = new FakeSettingsTargets();
  const staff = new FakeStaffNames();
  const revalidator = new RecordingPageRevalidator();
  const audit = new RecordingAuditLog();
  const tx = new PassThroughTransactionRunner();
  const clock = new MovableClock(new Date("2026-12-12T10:00:00Z"));
  const ids = new SequentialIds();
  const reader = new SettingsReader(settings, media, staff, targets);
  const writer = new SettingsWriter(settings, changes, reader, media, targets, revalidator, audit, tx, clock, ids);
  return {
    settings,
    changes,
    media,
    targets,
    staff,
    revalidator,
    audit,
    clock,
    ids,
    listGroups: new ListSettingsGroups(settings, staff),
    getGroup: new GetSettingsGroup(reader),
    save: new SaveSettingsGroup(reader, writer),
    listHistory: new ListSettingsHistory(changes, staff),
    getEntry: new GetSettingsHistoryEntry(changes, staff),
    restore: new RestoreSettingsChange(changes, reader, writer),
  };
}

export function actorWith(permissions: readonly Permission[], id = "u-staff", dashboardLanguage: "ar" | "en" = "ar"): Actor {
  return { id, name: "Test", email: "test@example.com", roleKey: "custom", roleName: { ar: "دور", en: "Role" }, isOwner: false, permissions: new Set(permissions), dashboardLanguage };
}

export const owner = actorWith(ALL_PERMISSIONS, "u-owner");
export const socialOnly = actorWith(["siteSocial"], "u-social");
export const writer = actorWith(["draft", "editOwn"], "u-writer");
