import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { Review } from "../domain/review";
import type { ReviewRepository, WorkRepository } from "../domain/repositories";
import { Work, type WorkFields } from "../domain/work";

/** Four books from the prototype (spec 10 §7 "Seed"); featured ones show on the About page. */
export const SEED_WORKS: readonly WorkFields[] = [
  { title: { ar: "ذاكرة الملح" }, author: { ar: "منى العتيبي" }, publisher: { ar: "دار سعاد الصباح" }, genre: { ar: "رواية" }, year: 2025, bookLanguage: "ar", pages: 312, kinds: ["proofreading", "copy_editing"], coverHue: 210, isFeatured: true },
  { title: { ar: "الخليج بعد النفط" }, author: { ar: "د. فهد الشمري" }, genre: { ar: "دراسة" }, year: 2025, bookLanguage: "ar", pages: 248, kinds: ["fact_checking", "editorial_review"], coverHue: 140, isFeatured: true },
  { title: { ar: "حكايات الفريج" }, author: { ar: "عبدالله الرشيد" }, genre: { ar: "قصص قصيرة" }, year: 2024, bookLanguage: "ar", pages: 176, kinds: ["proofreading"], coverHue: 32, isFeatured: true },
  { title: { en: "The Digital Newsroom" }, author: { en: "Sara Al-Mutairi" }, genre: { en: "Media" }, year: 2024, bookLanguage: "en", pages: 220, kinds: ["copy_editing", "editorial_review"], coverHue: 260 },
];

const SEED_REVIEWS = [
  { work: 0, name: "منى العتيبي", role: "روائية", quote: "خالد ما صحّح الأخطاء بس، فهم صوت الرواية وحافظ عليه.", show: true, pin: true },
  { work: 1, name: "د. فهد الشمري", role: "باحث", quote: "دقّق كل رقم ومصدر، وطلع بملاحظات أنقذت فصل كامل.", show: true, pin: false },
  { work: 2, name: "عبدالله الرشيد", role: "كاتب", quote: "شغل نظيف وفي الموعد.", show: false, pin: false },
] as const;

/**
 * Development data (spec 10 §7 "Seed"): four works and three reviews (one hidden, one pinned). Runs only on
 * an empty works table, so it is safe to run again. Production starts empty. Returns how many works it added.
 */
export async function seedDevelopmentWorks(works: WorkRepository, reviews: ReviewRepository, ids: IdGenerator, clock: ClockPort, ownerId: string): Promise<number> {
  if ((await works.listAll()).length > 0) return 0;
  const now = clock.now();
  const added: Work[] = [];
  for (const [position, fields] of SEED_WORKS.entries()) {
    const work = Work.create({ id: ids.newId(), fields: { ...fields, isVisible: true }, position, createdBy: ownerId, now });
    await works.save(work);
    added.push(work);
  }
  for (const [position, seed] of SEED_REVIEWS.entries()) {
    const review = Review.create({ id: ids.newId(), fields: { workId: added[seed.work]?.id ?? null, reviewerName: { ar: seed.name }, reviewerRole: { ar: seed.role }, quote: { ar: seed.quote }, hasPermission: true }, position, actorId: ownerId, now });
    if (seed.show) review.show(now);
    if (seed.pin) review.pin(now);
    await reviews.save(review);
  }
  return added.length;
}
