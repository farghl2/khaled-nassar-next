import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, Sunrise } from "lucide-react";
import { BriefArchiveList } from "@/features/brief-reader";
import { CollectionHeader } from "@/features/taxonomy-pages";
import { loadBriefArchive } from "@/server/composition/public-brief";
import { QueryView } from "@/shared/collection/query-view";
import type { Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { briefMetadata } from "../model/brief-metadata";
import { archivePage, languageOrNotFound, type BriefParams, type BriefSearch } from "../model/params";

type Props = { params: BriefParams; searchParams: BriefSearch };

/** /{language}/brief/archive (R-BRIEF-02): every brief in the language, newest first, 30 more per "Load more". */
export async function BriefArchivePage({ params, searchParams }: Props) {
  const language = languageOrNotFound((await params).language);
  const { t } = createI18n(language);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <CollectionHeader label={t("brief.label")} icon={Sunrise} title={t("brief.archive.title")} description={t("brief.archive.intro")} />
      <QueryView searchParams={searchParams} parse={archivePage}>
        {(page) => <ArchivePages language={language} pages={page} />}
      </QueryView>
    </main>
  );
}

/** Pages 1 to `pages`, each cached on its own, then "Load more" while there are older briefs. */
async function ArchivePages({ language, pages }: { language: Language; pages: number }) {
  const loaded = await Promise.all(Array.from({ length: pages }, (_, index) => loadBriefArchive(language, index + 1)));
  const entries = loaded.flatMap((page) => page.items);
  const total = loaded[0]?.meta.total ?? 0;
  const { t } = createI18n(language);
  if (entries.length === 0) return <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">{t("brief.empty.title")}</p>;
  return (
    <>
      <BriefArchiveList entries={entries} language={language} t={t} />
      {entries.length < total && pages < 20 ? (
        <Link href={`/${language}/brief/archive?page=${pages + 1}`} scroll={false} className="inline-flex min-h-11 items-center gap-2 self-center rounded-full border border-border px-6 font-semibold hover:border-primary">
          <ChevronDown className="size-4" aria-hidden />
          {t("brief.archive.loadMore")}
        </Link>
      ) : null}
    </>
  );
}

/** Every `?page=` points to the archive itself (canonical), so the metadata never reads the query (ADR 015). */
export async function generateBriefArchiveMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const language = languageOrNotFound((await params).language);
  const { t } = createI18n(language);
  const archive = await loadBriefArchive(language, 1);
  return briefMetadata({ language, title: t("brief.archive.title"), description: t("brief.archive.intro"), canonical: `/${language}/brief/archive`, indexable: archive.meta.total > 0, type: "website" });
}
