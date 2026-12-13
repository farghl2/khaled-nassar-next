import { describe, expect, it } from "vitest";
import { briefPath, clockTime, formatBriefDay } from "../lib/brief-format";
import { briefJsonLd, SPEAKABLE_CLASS } from "../lib/brief-json-ld";
import type { PublicBriefPageView } from "../types/brief-reader.types";

const BRIEF: PublicBriefPageView = {
  language: "ar",
  briefDate: "2026-12-02",
  isToday: true,
  publishedAt: "2026-12-02T04:00:00.000Z",
  updatedAt: "2026-12-02T04:10:00.000Z",
  items: [
    { position: 1, whatHappened: "قانون الإعلام", whyItMatters: "وضعك يتغير", myTake: "اللائحة هي الاختبار", article: { slug: "media-law-what-changes", title: "قانون الإعلام الجديد" } },
    { position: 2, whatHappened: "إغلاق الدائري", whyItMatters: "خطط طريقك", myTake: null, article: null },
  ],
  audio: null,
};

describe("brief dates and times (R-LANG-04)", () => {
  it("formats a Kuwait day with Latin digits in both languages", () => {
    expect(formatBriefDay("2026-12-02", "ar")).toBe("2 ديسمبر 2026");
    expect(formatBriefDay("2026-12-02", "en")).toBe("December 2, 2026");
  });

  it("writes the usual time as a 12-hour clock with its part of the day", () => {
    expect(clockTime("07:00")).toEqual({ clock: "7:00", period: "morning" });
    expect(clockTime("18:30")).toEqual({ clock: "6:30", period: "evening" });
    expect(clockTime("00:05")).toEqual({ clock: "12:05", period: "morning" });
  });

  it("points to the dated page", () => {
    expect(briefPath("en", "2026-12-02")).toBe("/en/brief/2026-12-02");
  });
});

describe("brief structured data (spec 06 §2.14)", () => {
  const publisher = { "@type": "NewsMediaOrganization", name: "Site" };
  const author = { "@type": "Person", name: "Khaled" };

  it("is a NewsArticle with speakable What happened lines and the linked articles as mentions", () => {
    const data = briefJsonLd({ siteUrl: "https://site.test", path: "/ar/brief/2026-12-02", headline: "موجز اليوم", description: "أهم اللي صار", brief: BRIEF, publisher, author });
    expect(data).toMatchObject({
      "@type": "NewsArticle",
      inLanguage: "ar-KW",
      url: "https://site.test/ar/brief/2026-12-02",
      datePublished: BRIEF.publishedAt,
      dateModified: BRIEF.updatedAt,
      publisher,
      author,
      speakable: { cssSelector: [`.${SPEAKABLE_CLASS}`] },
      mentions: [{ "@type": "NewsArticle", headline: "قانون الإعلام الجديد", url: "https://site.test/ar/articles/media-law-what-changes" }],
    });
    expect(data).not.toHaveProperty("audio");
  });

  it("adds an AudioObject when the brief has audio", () => {
    const data = briefJsonLd({ siteUrl: "https://site.test", path: "/ar/brief/2026-12-02", headline: "h", description: "d", brief: { ...BRIEF, audio: { url: "https://media.test/a.mp3", durationSeconds: 180 } }, publisher, author });
    expect(data.audio).toEqual({ "@type": "AudioObject", contentUrl: "https://media.test/a.mp3", encodingFormat: "audio/mpeg", duration: "PT180S" });
  });
});
