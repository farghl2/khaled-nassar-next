import type { ReactNode } from "react";
import Link from "next/link";
import { loadHomeBrief } from "@/server/composition/public-brief";
import { loadArticles, loadPublicSections } from "@/server/composition/public-collections";
import { loadLeadStory } from "@/server/composition/public-lead-story";
import { loadMostReadIds } from "@/server/composition/public-most-read";
import { loadPublicStoryFiles } from "@/server/composition/public-story-files";
import { BriefHomeBlock } from "@/features/brief-reader";
import { StoryFileCard } from "@/features/story-files-public";
import { CollectionArticleList } from "@/features/taxonomy-pages";
import { LeadStoryCard } from "./lead-story-card";
import { TYPE_GROUPS } from "@/shared/collection/collection-params";
import type { Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import type { HomeBlockKey } from "@/shared/vocabulary/site-navigation";

type BlockProps = { language: Language };
type HomeBlock = (props: BlockProps) => Promise<ReactNode>;

/** How many articles a list block shows; "Latest" leaves out the lead story. */
const LIST_SIZE = 6;

function BlockSection({ id, title, more, children }: { id: string; title: string; more?: { href: string; label: string }; children: ReactNode }) {
  return (
    <section aria-labelledby={`home-${id}`} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id={`home-${id}`} className="font-display text-xl font-bold">
          {title}
        </h2>
        {more ? (
          <Link href={more.href} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">
            {more.label}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/**
 * Above every block (spec 08 §2.1): the pinned lead story while the pin is in effect, else the newest article
 * (spec 06 §2.12). "Lead story" says it either way, so readers see no "pinned" label. Like the prototype's
 * "lead": a wide image, then headline, subheadline, date and reading time.
 */
export async function LeadStory({ language }: BlockProps) {
  const { article } = await loadLeadStory(language);
  if (!article) return null;
  const { items } = await loadArticles({ language, ids: [article.articleId], page: 1, pageSize: 1 });
  return <LeadStoryCard language={language} card={items[0]} fallback={article} />;
}
/** Today's brief, or the latest one labelled with its date (spec 06 §8.1, F-R04); nothing before the first brief. */
async function BriefBlock({ language }: BlockProps) {
  const { brief } = await loadHomeBrief(language);
  return brief ? <BriefHomeBlock brief={brief} language={language} /> : null;
}

async function LatestBlock({ language }: BlockProps) {
  const [{ items }, lead] = await Promise.all([loadArticles({ language, page: 1, pageSize: LIST_SIZE + 1 }), loadLeadStory(language)]);
  const rest = items.filter((item) => item.id !== lead.article?.articleId).slice(0, LIST_SIZE);
  if (rest.length === 0) return null;
  const { t } = createI18n(language);
  return (
    <BlockSection id="latest" title={t("home.blocks.latest")}>
      <CollectionArticleList language={language} articles={rest} />
    </BlockSection>
  );
}

async function ActiveFilesBlock({ language }: BlockProps) {
  const { active } = await loadPublicStoryFiles(language, 1);
  if (active.length === 0) return null;
  const { t } = createI18n(language);
  const labels = { active: t("site.storyFiles.active"), closed: t("site.storyFiles.closed"), updates: (count: number) => t("site.storyFiles.updates", { count }) };
  return (
    <BlockSection id="files" title={t("home.blocks.activeFiles")} more={{ href: `/${language}/files`, label: t("home.more") }}>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {active.slice(0, 3).map((file) => (
          <li key={file.id}>
            <StoryFileCard file={file} language={language} labels={labels} />
          </li>
        ))}
      </ul>
    </BlockSection>
  );
}

async function OpinionBlock({ language }: BlockProps) {
  const { items } = await loadArticles({ language, types: TYPE_GROUPS.views, page: 1, pageSize: 3 });
  if (items.length === 0) return null;
  const { t } = createI18n(language);
  return (
    <BlockSection id="opinion" title={t("home.blocks.opinion")} more={{ href: `/${language}/opinion`, label: t("home.more") }}>
      <CollectionArticleList language={language} articles={items} />
    </BlockSection>
  );
}

/** "Most read" (T-DATA-01): the platform counter's last 7 days, most views first; hidden until there are views. */
async function MostReadBlock({ language }: BlockProps) {
  const ids = await loadMostReadIds(language);
  if (ids.length === 0) return null;
  const { items } = await loadArticles({ language, ids, page: 1, pageSize: ids.length });
  const ordered = ids.flatMap((id) => items.filter((item) => item.id === id));
  if (ordered.length === 0) return null;
  const { t } = createI18n(language);
  return (
    <BlockSection id="most-read" title={t("home.blocks.mostRead")}>
      <CollectionArticleList language={language} articles={ordered} />
    </BlockSection>
  );
}

async function SectionsBlock({ language }: BlockProps) {
  const sections = (await loadPublicSections(language)).filter((section) => section.hasArticles);
  if (sections.length === 0) return null;
  const { t } = createI18n(language);
  return (
    <BlockSection id="sections" title={t("home.blocks.sections")}>
      <ul className="flex flex-wrap gap-2">
        {sections.map((section) => (
          <li key={section.id}>
            <Link href={`/${language}/sections/${section.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm hover:border-primary">
              {language === "en" ? section.nameEn : section.nameAr}
            </Link>
          </li>
        ))}
      </ul>
    </BlockSection>
  );
}

/**
 * The home block registry (spec 08 §2.1): the Navigation screen orders and hides these keys; each content
 * spec plugs its block in here. `null`: renders nothing here. Breaking is the site-wide bar under the
 * header (spec 06 §8.3, features/breaking-banner); this key only says whether it shows on the home page.
 * Not built yet: long reads (spec 07), WhatsApp signup and since your last visit (later).
 */
export const HOME_BLOCK_VIEWS: Readonly<Record<HomeBlockKey, HomeBlock | null>> = {
  breaking: null,
  since_last_visit: null,
  brief: BriefBlock,
  latest: LatestBlock,
  active_files: ActiveFilesBlock,
  opinion: OpinionBlock,
  long_reads: null,
  most_read: MostReadBlock,
  sections: SectionsBlock,
  whatsapp_signup: null,
};
