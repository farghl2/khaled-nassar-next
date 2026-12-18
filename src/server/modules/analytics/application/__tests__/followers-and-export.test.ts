import { describe, expect, it } from "vitest";
import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { RecordingAuditLog } from "@/server/platform/testing/fakes";
import { FollowerCountNotFoundError, InvalidFollowerEntryError, UnknownReportError } from "../../domain/analytics-errors";
import { GetArticleReport, GetCompare, GetContentTable, GetReaderActions } from "../content.use-cases";
import { csvCell, ExportReportCsv, toCsv, type ReportUseCases } from "../export-csv.use-case";
import { DeleteFollowerCount, GetFollowerCount, ListFollowerCounts, SaveFollowerCounts, UpdateFollowerCount } from "../followers.use-cases";
import { GetOverview } from "../overview.use-cases";
import { GetBriefReport, GetPublishingActivity } from "../publishing.use-cases";
import { GetAiTraffic, GetCrawlerActivity, GetSearchReport } from "../search-realtime-ai.use-cases";
import { GetAudience, GetSources, GetTraffic } from "../traffic-audience.use-cases";
import { actor, article, reportKit, row } from "./fakes/report-fakes";

const q = { range: "28d", compare: "previous", language: "all" } as const;
const editor = actor(["followers", "analytics"]);

describe("follower counts (A-STATS-12)", () => {
  function kit() {
    const k = reportKit();
    const audit = new RecordingAuditLog();
    return { ...k, audit, save: new SaveFollowerCounts(k.followers, audit, k.clock), update: new UpdateFollowerCount(k.followers, audit), remove: new DeleteFollowerCount(k.followers, audit), get: new GetFollowerCount(k.followers), list: new ListFollowerCounts(k.followers, k.clock) };
  }

  it("saves a day's counts, replaces a saved day and records who did it", async () => {
    const k = kit();
    const saved = await k.save.execute(editor, { recordedOn: "2026-12-18", counts: { whatsapp_ar: 15_000, x: null } });
    expect(saved).toEqual([{ id: expect.any(String), platform: "whatsapp_ar", recordedOn: "2026-12-18", followers: 15_000, recordedBy: "u1" }]);
    await k.save.execute(editor, { recordedOn: "2026-12-18", counts: { whatsapp_ar: 15_500 } });
    expect(k.followers.rows).toHaveLength(1);
    expect(k.followers.rows[0]?.followers).toBe(15_500);
    expect(k.audit.entries[0]).toMatchObject({ action: "followers_recorded", entityType: "follower_count", details: { recordedOn: "2026-12-18", platforms: ["whatsapp_ar"] } });
    await expect(k.save.execute(editor, { recordedOn: "2026-12-19", counts: { x: 1 } })).rejects.toBeInstanceOf(InvalidFollowerEntryError);
    await expect(k.save.execute(actor(["analytics"]), { recordedOn: "2026-12-18", counts: { x: 1 } })).rejects.toBeInstanceOf(PermissionDeniedError);
  });

  it("corrects and deletes one count", async () => {
    const k = kit();
    const [row1] = await k.save.execute(editor, { recordedOn: "2026-12-01", counts: { instagram: 900 } });
    expect(await k.get.execute(editor, { id: row1!.id })).toMatchObject({ platform: "instagram", followers: 900 });
    await expect(k.get.execute(actor(["analytics"]), { id: row1!.id })).rejects.toBeInstanceOf(PermissionDeniedError);
    await expect(k.get.execute(editor, { id: "00000000-0000-7000-8000-000000000999" })).rejects.toBeInstanceOf(FollowerCountNotFoundError);
    expect(await k.update.execute(editor, { id: row1!.id, followers: 950 })).toMatchObject({ followers: 950 });
    await expect(k.update.execute(editor, { id: row1!.id, followers: -1 })).rejects.toBeInstanceOf(InvalidFollowerEntryError);
    await expect(k.update.execute(editor, { id: "00000000-0000-7000-8000-000000000999", followers: 1 })).rejects.toBeInstanceOf(FollowerCountNotFoundError);
    await k.remove.execute(editor, { id: row1!.id });
    expect(k.followers.rows).toEqual([]);
    await expect(k.remove.execute(editor, { id: row1!.id })).rejects.toBeInstanceOf(FollowerCountNotFoundError);
    expect(k.audit.entries.map((entry) => entry.action)).toEqual(["followers_recorded", "followers_updated", "followers_deleted"]);
  });

  it("lists the period, the newest count per platform and the reminder", async () => {
    const k = kit();
    await k.save.execute(editor, { recordedOn: "2026-12-01", counts: { whatsapp_ar: 100, x: 50 } });
    await k.save.execute(editor, { recordedOn: "2026-12-05", counts: { whatsapp_ar: 120 } });
    const { data } = await k.list.execute(actor(["analytics"]), q);
    expect(data?.rows.map((r) => `${r.recordedOn}:${r.platform}`)).toEqual(["2026-12-05:whatsapp_ar", "2026-12-01:whatsapp_ar", "2026-12-01:x"]);
    expect(data?.latest).toEqual([
      { platform: "whatsapp_ar", recordedOn: "2026-12-05", followers: 120 },
      { platform: "x", recordedOn: "2026-12-01", followers: 50 },
    ]);
    expect(data?.reminderDue).toBe(true);
    await k.save.execute(editor, { recordedOn: "2026-12-17", counts: { youtube: 3 } });
    expect((await k.list.execute(actor(["analytics"]), q)).data?.reminderDue).toBe(false);
  });

  it("shows a count typed in today in the history, so it can be corrected", async () => {
    const k = kit();
    await k.save.execute(editor, { recordedOn: "2026-12-18", counts: { x: 70 } });
    expect((await k.list.execute(actor(["analytics"]), q)).data?.rows.map((r) => r.recordedOn)).toEqual(["2026-12-18"]);
  });
});

describe("CSV export (spec 11 §2.9)", () => {
  function exportKit() {
    const k = reportKit();
    const d = k.deps;
    const reports: ReportUseCases = {
      overview: new GetOverview(d),
      traffic: new GetTraffic(d),
      sources: new GetSources(d),
      audience: new GetAudience(d),
      content: new GetContentTable(d),
      article: new GetArticleReport(d),
      compare: new GetCompare(d),
      brief: new GetBriefReport(d),
      actions: new GetReaderActions(d),
      publishing: new GetPublishingActivity(d),
      search: new GetSearchReport(d),
      aiTraffic: new GetAiTraffic(d),
      crawlers: new GetCrawlerActivity(d),
    };
    return { ...k, exporter: new ExportReportCsv(reports) };
  }
  const cq = { ...q, sort: "views", direction: "desc", page: 1 } as const;
  const exporter = actor(["analytics", "export"]);

  it("escapes cells and refuses formulas", () => {
    expect([csvCell(null), csvCell(3), csvCell("a,b"), csvCell('say "hi"'), csvCell("=SUM(A1)"), csvCell("line\nbreak")]).toEqual(["", "3", '"a,b"', '"say ""hi"""', "'=SUM(A1)", '"line\nbreak"']);
    expect(toCsv({ columns: ["title", "views"], rows: [["خبر", 5]] }, "ar")).toBe("﻿العنوان,المشاهدات\r\nخبر,5\r\n");
  });

  it("needs export and a known report", async () => {
    const k = exportKit();
    await expect(k.exporter.execute(actor(["analytics"]), "overview", cq, k.clock.now())).rejects.toBeInstanceOf(PermissionDeniedError);
    await expect(k.exporter.execute(exporter, "secrets", cq, k.clock.now())).rejects.toBeInstanceOf(UnknownReportError);
  });

  it("exports every row of the content table with headers in the dashboard language", async () => {
    const k = exportKit();
    k.content.articles = Array.from({ length: 30 }, (_, index) => article({ articleId: `0193f000-0000-7000-8000-${String(index).padStart(12, "0")}`, title: index === 0 ? "Gulf, today" : `Story ${index}` }));
    const { filename, csv } = await k.exporter.execute(actor(["analytics", "export"], "en"), "content", cq, k.clock.now());
    expect(filename).toBe("content-2026-11-20-2026-12-17.csv");
    const lines = csv.trimEnd().split("\r\n");
    expect(lines[0]).toBe("﻿Headline,Language,Section,Type,Story file,Published,Views,Users,Average engagement (seconds),Reached 75%,Shares,WhatsApp joins,Platform views");
    expect(lines).toHaveLength(31);
    expect(csv).toContain('"Gulf, today"');
  });

  it.each(["overview", "traffic", "sources", "audience", "compare", "brief", "actions", "publishing", "search", "ai-traffic", "crawlers"])("exports %s", async (report) => {
    const k = exportKit();
    k.ga4.answer = () => [row(["20261120", "x", "y", "z"], 1, 2, 3)];
    const { csv } = await k.exporter.execute(exporter, report, cq, k.clock.now());
    expect(csv.startsWith("﻿")).toBe(true);
    k.access.ids = null;
    expect((await k.exporter.execute(exporter, report, { ...cq, range: "7d" }, k.clock.now())).csv.split("\r\n").length).toBeGreaterThanOrEqual(2);
  });
});
