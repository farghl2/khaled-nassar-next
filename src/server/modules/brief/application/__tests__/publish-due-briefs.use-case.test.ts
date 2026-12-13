import { describe, expect, it } from "vitest";
import { BriefDate } from "../../domain/brief-date";
import { DailyBrief } from "../../domain/daily-brief";
import { briefKit, items, NOW, type BriefKit } from "./brief-test-kit";

/** A scheduled Arabic brief for `day` at `at`, stored directly. */
async function scheduled(k: BriefKit, id: string, day: string, at: string, language: "ar" | "en" = "ar") {
  const brief = DailyBrief.create({ id, language, briefDate: BriefDate.of(day), createdBy: "u-1", now: NOW });
  brief.replaceItems(items(3), NOW);
  brief.schedule(new Date(at), NOW);
  await k.briefs.save(brief);
}

describe("PublishDueBriefs (spec 06 §4.1, §2.7 B)", () => {
  it("publishes due briefs at their scheduled time as the system, and leaves future ones", async () => {
    const k = briefKit();
    await scheduled(k, "b-due", "2026-12-02", "2026-12-02T04:00:00Z");
    await scheduled(k, "b-future", "2026-12-03", "2026-12-03T04:00:00Z");
    k.clock.advance(14 * 60 * 60 * 1000);

    expect(await k.publishDue.execute()).toEqual({ published: 1 });
    expect((await k.briefs.findById("b-due"))?.props).toMatchObject({ status: "published", publishedAt: new Date("2026-12-02T04:00:00Z") });
    expect((await k.briefs.findById("b-future"))?.props.status).toBe("scheduled");
    expect(k.audit.entries).toEqual([{ actorId: null, action: "brief_published", entityType: "daily_brief", entityId: "b-due", details: { onSchedule: true } }]);
    expect(k.refresh.tags).toContain("brief:ar:2026-12-02");
    expect(k.search.urls).toContain("https://site.test/ar/brief/2026-12-02");
    expect(k.readers.published).toEqual([{ id: "b-due", language: "ar", briefDate: "2026-12-02" }]);
    expect(await k.publishDue.execute()).toEqual({ published: 0 });
  });

  it("publishes each brief once when two runs overlap", async () => {
    const k = briefKit();
    await scheduled(k, "b-ar", "2026-12-02", "2026-12-02T04:00:00Z");
    await scheduled(k, "b-en", "2026-12-02", "2026-12-02T04:30:00Z", "en");
    k.clock.advance(14 * 60 * 60 * 1000);

    const runs = await Promise.all([k.publishDue.execute(), k.publishDue.execute()]);
    expect(runs.reduce((sum, run) => sum + run.published, 0)).toBe(2);
    expect(k.audit.actions()).toEqual(["brief_published", "brief_published"]);
    expect(k.readers.published.map((b) => b.id).sort()).toEqual(["b-ar", "b-en"]);
  });

  it("limits the run to the given ids", async () => {
    const k = briefKit();
    await scheduled(k, "b-ar", "2026-12-02", "2026-12-02T04:00:00Z");
    await scheduled(k, "b-en", "2026-12-02", "2026-12-02T04:30:00Z", "en");
    k.clock.advance(14 * 60 * 60 * 1000);
    expect(await k.publishDue.execute({ ids: ["b-en"] })).toEqual({ published: 1 });
    expect((await k.briefs.findById("b-ar"))?.props.status).toBe("scheduled");
  });
});
