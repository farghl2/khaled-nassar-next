import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { FOLLOWER_PLATFORMS, type FollowerPlatform } from "@/shared/vocabulary/analytics";
import { FollowerCountNotFoundError } from "../domain/analytics-errors";
import { checkFollowerCount, followerReminderDue, readFollowerEntry, type FollowerEntry } from "../domain/follower-count";
import { kuwaitDay } from "../domain/kuwait-day";
import { resolveReportRequest, type ReportQuery } from "../domain/report-request";
import type { FollowerCountRow, FollowerCounts, ReportResult } from "./ports/report-ports";

/**
 * A-STATS-12: follower counts typed in by hand. Saving the same platform and day again replaces the
 * number, so a repeated save is harmless (no idempotency key needed).
 */
export class SaveFollowerCounts {
  constructor(
    private readonly counts: FollowerCounts,
    private readonly audit: AuditLog,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, entry: FollowerEntry): Promise<FollowerCountRow[]> {
    requirePermission(actor, "followers");
    const { recordedOn, counts } = readFollowerEntry(entry, kuwaitDay(this.clock.now()));
    const saved = await Promise.all(counts.map(([platform, followers]) => this.counts.upsert(platform, recordedOn, followers, actor.id)));
    await this.audit.record({ actorId: actor.id, action: "followers_recorded", entityType: "follower_count", details: { recordedOn, platforms: counts.map(([platform]) => platform) } });
    return saved;
  }
}

export class UpdateFollowerCount {
  constructor(
    private readonly counts: FollowerCounts,
    private readonly audit: AuditLog,
  ) {}

  async execute(actor: Actor, input: { id: string; followers: number }): Promise<FollowerCountRow> {
    requirePermission(actor, "followers");
    checkFollowerCount(input.followers);
    const row = await this.counts.find(input.id);
    if (!row) throw new FollowerCountNotFoundError();
    const updated = await this.counts.update(input.id, input.followers);
    await this.audit.record({ actorId: actor.id, action: "followers_updated", entityType: "follower_count", entityId: input.id, details: { platform: row.platform, recordedOn: row.recordedOn, from: row.followers, to: input.followers } });
    return updated;
  }
}

/** One row, for the correction page. */
export class GetFollowerCount {
  constructor(private readonly counts: FollowerCounts) {}

  async execute(actor: Actor, input: { id: string }): Promise<FollowerCountRow> {
    requirePermission(actor, "followers");
    const row = await this.counts.find(input.id);
    if (!row) throw new FollowerCountNotFoundError();
    return row;
  }
}

export class DeleteFollowerCount {
  constructor(
    private readonly counts: FollowerCounts,
    private readonly audit: AuditLog,
  ) {}

  async execute(actor: Actor, input: { id: string }): Promise<void> {
    requirePermission(actor, "followers");
    const row = await this.counts.find(input.id);
    if (!row) throw new FollowerCountNotFoundError();
    await this.counts.delete(input.id);
    await this.audit.record({ actorId: actor.id, action: "followers_deleted", entityType: "follower_count", entityId: input.id, details: { platform: row.platform, recordedOn: row.recordedOn, followers: row.followers } });
  }
}

export type FollowerReport = {
  rows: FollowerCountRow[];
  latest: { platform: FollowerPlatform; recordedOn: string; followers: number }[];
  reminderDue: boolean;
};

/** The followers screen: the rows of the period, the newest count of each platform and the reminder. */
export class ListFollowerCounts {
  constructor(
    private readonly counts: FollowerCounts,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, query: ReportQuery): Promise<ReportResult<FollowerReport>> {
    requirePermission(actor, "analytics");
    const now = this.clock.now();
    const request = resolveReportRequest(query, now);
    // Fixed ranges end yesterday (GA's data lags); counts are typed in, so the history also shows today's,
    // which the journalist may need to correct right away.
    const history = query.range === "custom" ? request.period : { from: request.period.from, to: kuwaitDay(now) };
    const [rows, latest, newest] = await Promise.all([this.counts.inPeriod(history), this.counts.latestOnOrBefore(kuwaitDay(now)), this.counts.newestDay()]);
    return {
      data: {
        rows: rows.sort((a, b) => b.recordedOn.localeCompare(a.recordedOn) || FOLLOWER_PLATFORMS.indexOf(a.platform) - FOLLOWER_PLATFORMS.indexOf(b.platform)),
        latest: latest.map(({ platform, recordedOn, followers }) => ({ platform, recordedOn, followers })).sort((a, b) => FOLLOWER_PLATFORMS.indexOf(a.platform) - FOLLOWER_PLATFORMS.indexOf(b.platform)),
        reminderDue: followerReminderDue(newest, kuwaitDay(now)),
      },
      sources: [{ kind: "manual", status: "ok", asOf: null }],
    };
  }
}
