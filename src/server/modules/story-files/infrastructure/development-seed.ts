import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import type { StoryFileRepository, TimelineEventRepository } from "../domain/repositories";
import { StoryFile } from "../domain/story-file";
import { TimelineEvent } from "../domain/timeline-event";

type SeedEvent = { day: string; textAr: string; textEn: string; sourceAr: string; sourceEn: string; isKey?: boolean };
type SeedFile = { slug: string; nameAr: string; nameEn: string; whereAr: string; whereEn: string; events: SeedEvent[] };

/**
 * Development data (spec 05 §7 "Seed"): the prototype's three files with their manual timeline events,
 * as drafts. Making them public needs an image and, for key questions, published articles; the seed
 * adds those once spec 03 and spec 02 have article and image seeds. Production starts empty.
 */
export const SEED_STORY_FILES: readonly SeedFile[] = [
  {
    slug: "media-law",
    nameAr: "قانون تنظيم الإعلام الجديد",
    nameEn: "Kuwait's new media law",
    whereAr: "القانون صدر ويُطبّق في أبريل 2027، واللائحة التنفيذية لم تصدر بعد.",
    whereEn: "The law is out and takes effect in April 2027. The executive regulations haven't been issued yet.",
    events: [
      { day: "2026-10-04", textAr: "نشر القانون في الجريدة الرسمية", textEn: "Law published in the official gazette", sourceAr: "الكويت اليوم", sourceEn: "Kuwait Al-Youm", isKey: true },
      { day: "2025-01-15", textAr: "وقف إصدار تراخيص الصحف الإلكترونية حتى صدور القانون", textEn: "New e-newspaper licences paused until the new law", sourceAr: "وزارة الإعلام", sourceEn: "Ministry of Information" },
    ],
  },
  {
    slug: "housing",
    nameAr: "ملف الإسكان",
    nameEn: "The housing file",
    whereAr: "مشاريع جديدة أُعلن عنها، والسؤال المفتوح هو سرعة التوزيع.",
    whereEn: "New projects announced. The open question is how fast plots get allocated.",
    events: [{ day: "2026-11-02", textAr: "إعلان مشاريع سكنية جديدة", textEn: "New housing projects announced", sourceAr: "المؤسسة العامة للرعاية السكنية", sourceEn: "Public Authority for Housing Welfare", isKey: true }],
  },
  {
    slug: "gcc-rail",
    nameAr: "سكة القطار الخليجي",
    nameEn: "The GCC railway",
    whereAr: "الأعمال مستمرة في الجزء الكويتي، وموعد التشغيل الكامل لم يُحسم.",
    whereEn: "Work continues on Kuwait's section. Full operation date isn't settled.",
    events: [],
  },
];

/** Adds the seed files whose slugs don't exist yet; safe to run again. Returns how many files it added. */
export async function seedDevelopmentStoryFiles(files: StoryFileRepository, events: TimelineEventRepository, ids: IdGenerator, clock: ClockPort, createdBy: string): Promise<number> {
  let added = 0;
  for (const seed of SEED_STORY_FILES) {
    if (await files.slugExists(seed.slug)) continue;
    const now = clock.now();
    const file = StoryFile.create({ id: ids.newId(), slug: seed.slug, nameAr: seed.nameAr, nameEn: seed.nameEn, whereAr: seed.whereAr, whereEn: seed.whereEn, createdBy, now });
    await files.save(file);
    for (const [index, event] of seed.events.entries()) {
      await events.save(
        TimelineEvent.createManual({
          id: ids.newId(),
          storyFileId: file.props.id,
          eventDate: event.day,
          textAr: event.textAr,
          textEn: event.textEn,
          sourceAr: event.sourceAr,
          sourceEn: event.sourceEn,
          isKey: event.isKey ?? false,
          position: index + 1,
          createdBy,
          now,
        }),
      );
    }
    added += 1;
  }
  return added;
}
