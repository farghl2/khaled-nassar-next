import { describe, expect, it } from "vitest";
import { FixedClock } from "@/server/platform/clock/fixed-clock";
import { CachedGoogleRead } from "../cached-google-read";
import { FakeGoogleAccess } from "./fakes/report-fakes";
import { InMemoryReportCache } from "./fakes/in-memory-analytics";

const T0 = new Date("2026-12-18T09:00:00Z");
const later = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);

function kit() {
  const access = new FakeGoogleAccess();
  const cache = new InMemoryReportCache();
  let calls = 0;
  const read = (now: Date, answer: { ok: true; value: number } | { ok: false; code: "unavailable" | "not_found" }, customDimensions: string[] = []) =>
    new CachedGoogleRead(access, cache, new FixedClock(now)).read({ report: "overview", kind: "ga4", parts: { a: 1 }, ttlMs: 15 * 60_000, customDimensions }, async () => {
      calls += 1;
      return answer;
    });
  return { access, cache, read, calls: () => calls };
}

describe("CachedGoogleRead (T-GA-03, spec 11 §2.2)", () => {
  it("asks Google once, keeps the answer and records the sync", async () => {
    const k = kit();
    expect(await k.read(T0, { ok: true, value: 7 })).toEqual({ data: 7, source: { kind: "ga4", status: "ok", asOf: T0.toISOString() } });
    expect(k.access.syncedAt).toEqual([T0]);
    expect(await k.read(later(10), { ok: true, value: 8 })).toMatchObject({ data: 7, source: { status: "ok", asOf: T0.toISOString() } });
    expect(k.calls()).toBe(1);
  });

  it("replaces an expired answer", async () => {
    const k = kit();
    await k.read(T0, { ok: true, value: 7 });
    expect(await k.read(later(20), { ok: true, value: 8 })).toMatchObject({ data: 8, source: { status: "ok" } });
    expect(k.calls()).toBe(2);
  });

  it("shows the last answer as stale when Google fails, and failing with nothing kept", async () => {
    const k = kit();
    expect(await k.read(T0, { ok: false, code: "unavailable" })).toEqual({ data: null, source: { kind: "ga4", status: "failing", asOf: null } });
    await k.read(later(1), { ok: true, value: 7 });
    expect(await k.read(later(30), { ok: false, code: "unavailable" })).toEqual({ data: 7, source: { kind: "ga4", status: "stale", asOf: later(1).toISOString() } });
  });

  it("says which custom dimensions to create when GA4 doesn't know one", async () => {
    const k = kit();
    expect(await k.read(T0, { ok: false, code: "not_found" }, ["content_id"])).toEqual({ data: null, source: { kind: "ga4", status: "waiting_for_dimension", asOf: null, missingDimensions: ["content_id"] } });
  });

  it("is not connected without a key or a property", async () => {
    const k = kit();
    k.access.ids = null;
    expect((await k.read(T0, { ok: true, value: 1 })).source.status).toBe("not_connected");
    k.access.ids = { ...new FakeGoogleAccess().ids!, propertyId: "" };
    expect((await k.read(T0, { ok: true, value: 1 })).source.status).toBe("not_connected");
    expect(k.calls()).toBe(0);
  });
});
