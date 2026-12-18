import { describe, expect, it } from "vitest";
import { liveJsonLd } from "../lib/live-json-ld";

const update = (n: number) => ({ id: `u${n}`, text: `تحديث ${n}`, image: null, isKey: false, postedAt: `2026-12-13T09:${String(n).padStart(2, "0")}:00.000Z`, editedAt: null });

describe("live structured data (spec 06 §2.14)", () => {
  const base = { siteUrl: "https://site.test", path: "/ar/live/assembly", title: "جلسة", description: "ملخص", language: "ar" as const, startedAt: "2026-12-13T09:00:00.000Z", updatedAt: "2026-12-13T09:30:00.000Z", publisher: {}, author: {} };

  it("is a LiveBlogPosting with the start time and the latest 20 updates", () => {
    const data = liveJsonLd({ ...base, endedAt: null, updates: Array.from({ length: 25 }, (_, n) => update(n)) });
    expect(data).toMatchObject({ "@type": "LiveBlogPosting", coverageStartTime: base.startedAt, url: "https://site.test/ar/live/assembly", inLanguage: "ar-KW" });
    expect(data).not.toHaveProperty("coverageEndTime");
    expect((data.liveBlogUpdate as unknown[]).length).toBe(20);
    expect((data.liveBlogUpdate as Record<string, unknown>[])[0]).toMatchObject({ "@type": "BlogPosting", articleBody: "تحديث 0", datePublished: "2026-12-13T09:00:00.000Z" });
  });

  it("adds the end time once the coverage ended", () => {
    expect(liveJsonLd({ ...base, endedAt: "2026-12-13T12:00:00.000Z", updates: [] })).toMatchObject({ coverageEndTime: "2026-12-13T12:00:00.000Z" });
  });
});
