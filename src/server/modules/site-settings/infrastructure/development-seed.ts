import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { Page, type PageBlock } from "../domain/page";
import type { PageRepository, PageRevisionRepository } from "../domain/repositories";

const paragraph = (text: string): PageBlock => ({ type: "paragraph", content: [{ text }] });

/**
 * `pnpm db:seed` (development and e2e): one published custom page, so the footer, sitemap and redirect
 * checks have a static page to work with. Skipped when its slug is taken. Returns how many were added.
 */
export async function seedDevelopmentPages(pages: PageRepository, revisions: PageRevisionRepository, ids: IdGenerator, now: Date, ownerId: string): Promise<number> {
  const slug = "how-we-work";
  if (await pages.isSlugUsed(slug)) return 0;
  const page = Page.createCustom({ id: ids.newId(), titleAr: "كيف نشتغل", titleEn: "How we work", slug, createdBy: ownerId, now });
  page.updateDraft(
    {
      bodyAr: [paragraph("نكتب الخبر بعد ما نتأكد منه من مصدرين على الأقل، ونفصل الرأي عن الخبر.")],
      bodyEn: [paragraph("We publish a story once two sources confirm it, and we keep opinion apart from news.")],
    },
    ownerId,
    now,
  );
  page.publish(ownerId, now);
  await pages.save(page);
  await revisions.append({ id: ids.newId(), pageId: page.props.id, action: "published", snapshot: page.snapshot(), createdBy: ownerId, createdAt: now });
  return 1;
}
