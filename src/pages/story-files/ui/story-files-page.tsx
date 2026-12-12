import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, FolderOpen } from "lucide-react";
import { loadPublicStoryFiles } from "@/server/composition/public-story-files";
import { StoryFileCard } from "@/features/story-files-public";
import { CollectionHeader } from "@/features/taxonomy-pages";
import { collectionMetadata } from "@/shared/collection/collection-seo";
import { QueryView } from "@/shared/collection/query-view";
import type { Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { languageOrNotFound, pageParam, type FileSearch, type FilesParams } from "../model/params";

type Props = { params: FilesParams; searchParams: FileSearch };

/** /{language}/files (spec 05 §8, R-FILE-02): active files, then closed files with "Load more". */
export function StoryFilesPage(props: Props) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 px-4 py-8">
      <StoryFilesContent {...props} />
    </main>
  );
}

const closedParam = (search: Record<string, string | string[] | undefined>) => pageParam(search, "closed");

async function StoryFilesContent({ params, searchParams }: Props) {
  const language = languageOrNotFound((await params).language);
  const { t } = createI18n(language);
  return (
    <>
      <CollectionHeader label={t("site.storyFiles.label")} icon={FolderOpen} title={t("site.storyFiles.title")} description={t("site.storyFiles.intro")} />
      <QueryView searchParams={searchParams} parse={closedParam}>
        {(closedPage) => <StoryFilesList language={language} closedPage={closedPage} />}
      </QueryView>
    </>
  );
}

/** Active files, then the first 12 × `closedPage` closed files with "Load more". */
async function StoryFilesList({ language, closedPage }: { language: Language; closedPage: number }) {
  const { active, closed, closedMeta } = await loadPublicStoryFiles(language, closedPage);
  const { t } = createI18n(language);
  const labels = { active: t("site.storyFiles.active"), closed: t("site.storyFiles.closed"), updates: (count: number) => t("site.storyFiles.updates", { count }) };

  return (
    <>
      {active.length === 0 && closed.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border p-10 text-center">
          <p className="text-muted-foreground">{t("site.storyFiles.empty")}</p>
          <Link href={`/${language}`} className="inline-flex min-h-11 items-center font-semibold text-primary">{t("site.storyFiles.latest")}</Link>
        </div>
      ) : null}
      {active.length > 0 ? (
        <section aria-labelledby="active-files">
          {/* Cards use h3: this h2 keeps the heading order h1 → h2 → h3 (axe heading-order). */}
          <h2 id="active-files" className="sr-only">{t("site.storyFiles.activeTitle")}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {active.map((file) => (
              <li key={file.id}><StoryFileCard file={file} language={language} labels={labels} /></li>
            ))}
          </ul>
        </section>
      ) : null}
      {closed.length > 0 ? (
        <section className="flex flex-col gap-4" aria-labelledby="closed-files">
          <h2 id="closed-files" className="text-lg font-bold">{t("site.storyFiles.closedTitle")}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {closed.map((file, index) => (
              <li key={file.id} id={`closed-${index + 1}`} className="scroll-mt-24"><StoryFileCard file={file} language={language} labels={labels} /></li>
            ))}
          </ul>
          {closed.length < closedMeta.total ? (
            <Link href={`/${language}/files?closed=${closedPage + 1}#closed-${closed.length + 1}`} scroll={false} className="inline-flex min-h-11 items-center gap-2 self-center rounded-full border border-border px-6 font-semibold hover:border-primary">
              <ChevronDown className="size-4" aria-hidden />
              {t("site.storyFiles.loadMore")}
            </Link>
          ) : null}
        </section>
      ) : null}
    </>
  );
}

export async function generateStoryFilesMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const language = languageOrNotFound((await params).language);
  const closedPage = pageParam(await searchParams, "closed");
  const { t } = createI18n(language);
  const other = language === "ar" ? "en" : "ar";
  const [here, there] = await Promise.all([loadPublicStoryFiles(language, 1), loadPublicStoryFiles(other, 1)]);
  const has = (list: typeof here) => list.active.length + list.closed.length > 0;
  return collectionMetadata({
    language,
    title: t("site.storyFiles.title"),
    description: t("site.storyFiles.intro"),
    path: `/${language}/files`,
    otherLanguagePath: has(there) ? `/${other}/files` : null,
    indexable: has(here) && closedPage === 1,
  });
}
