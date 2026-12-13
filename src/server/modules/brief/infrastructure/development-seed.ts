import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { BriefDate, kuwaitTimeOn } from "../domain/brief-date";
import type { BriefRepository } from "../domain/brief-repository";
import { DailyBrief, type BriefItemText } from "../domain/daily-brief";

/** Yesterday's brief, out at 7:00 Kuwait time: the reader pages have something to show (spec 06 §7 "Seed"). */
export const SEED_PUBLISHED_ITEMS: readonly BriefItemText[] = [
  {
    whatHappened: "مجلس الوزراء أقرّ اللائحة التنفيذية لقانون الإعلام الجديد.",
    whyItMatters: "لو عندك حساب إخباري أو موقع، تحتاج ترخيص قبل أبريل 2027.",
    myTake: "اللائحة أوضح من القانون، لكن مدة الترخيص قصيرة.",
  },
  {
    whatHappened: "إغلاق جزئي للدائري الخامس عند تقاطع الجهراء لمدة أسبوعين.",
    whyItMatters: "خطط طريقك الصبح، الزحمة بتزيد بين 7 و9.",
  },
  {
    whatHappened: "البنك المركزي ثبّت سعر الخصم عند 4%.",
    whyItMatters: "أقساط القروض ما بتتغير هالشهر.",
    myTake: "التثبيت متوقع، الأهم قرار مارس.",
  },
];

/** Today's draft, two items in: the journalist adds the third and publishes (F-J08). */
export const SEED_DRAFT_ITEMS: readonly BriefItemText[] = [
  {
    whatHappened: "أمطار متوقعة على الكويت من العصر إلى الليل.",
    whyItMatters: "الأرصاد تنصح بتجنب الطرق المنخفضة بعد الساعة 4.",
  },
  {
    whatHappened: "فتح باب التسجيل في برنامج الإسكان الجديد.",
    whyItMatters: "التسجيل لمدة شهر، والأولوية للطلبات القديمة.",
  },
];

/**
 * Development data (spec 06 §7 "Seed"): an Arabic brief published yesterday and today's Arabic draft.
 * Adds only what is missing, so it is safe to run again. Production starts empty. Returns how many it added.
 */
export async function seedDevelopmentBriefs(briefs: BriefRepository, ids: IdGenerator, clock: ClockPort, createdBy: string): Promise<number> {
  const now = clock.now();
  const today = BriefDate.today(now);
  const yesterday = today.addDays(-1);
  let added = 0;

  if (!(await briefs.findByLanguageAndDate("ar", yesterday))) {
    const published = DailyBrief.create({ id: ids.newId(), language: "ar", briefDate: yesterday, createdBy, now });
    published.replaceItems(SEED_PUBLISHED_ITEMS, now);
    published.publish(now);
    // As if it went out at the usual time yesterday morning.
    const outAt = kuwaitTimeOn(yesterday.value, "07:00");
    published.props = { ...published.props, publishedAt: outAt, createdAt: outAt };
    await briefs.save(published);
    added += 1;
  }

  if (!(await briefs.findByLanguageAndDate("ar", today))) {
    const draft = DailyBrief.create({ id: ids.newId(), language: "ar", briefDate: today, createdBy, now });
    draft.replaceItems(SEED_DRAFT_ITEMS, now);
    await briefs.save(draft);
    added += 1;
  }
  return added;
}
