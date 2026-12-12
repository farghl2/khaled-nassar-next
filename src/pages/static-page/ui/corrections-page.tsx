import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CorrectionsList } from "@/features/static-pages";
import { LoadMoreLink } from "@/features/taxonomy-pages";
import { loadCorrectionsLog } from "@/server/composition/public-pages";
import { collectionParams } from "@/shared/collection/collection-params";
import { QueryView } from "@/shared/collection/query-view";
import { isLanguage, type Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";

type Props = { params: Promise<{ language: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * /{lang}/corrections (R-PAGE-03, spec 08 §2.18): every correction of an article published in this
 * language, newest first. Page 1 is in the cached HTML; "Load more" (?page=N) streams in (ADR 015).
 */
export async function CorrectionsPage({ params, searchParams }: Props) {
  const { language } = await params;
  // The build placeholder isn't a language: it answers not found before any read (ADR 015).
  if (!isLanguage(language)) notFound();
  const { t } = createI18n(language);
  return (
    <main id="content" className="mx-auto flex w-full max-w-[680px] flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold">{t("staticPages.corrections.title")}</h1>
        <p className="text-muted-foreground">{t("staticPages.corrections.intro")}</p>
      </header>
      <QueryView searchParams={searchParams} parse={collectionParams}>
        {({ page }) => <CorrectionsLog language={language} page={page} />}
      </QueryView>
    </main>
  );
}

async function CorrectionsLog({ language, page }: { language: Language; page: number }) {
  const { t } = createI18n(language);
  const log = await loadCorrectionsLog(language, page);
  return (
    <>
      <CorrectionsList items={log.items} language={language} labels={{ empty: t("staticPages.corrections.empty") }} />
      <LoadMoreLink language={language} basePath={`/${language}/corrections`} page={page} group="all" shown={log.shown} total={log.total} />
    </>
  );
}

export async function generateCorrectionsMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { language } = await params;
  if (!isLanguage(language)) return {};
  const { t } = createI18n(language);
  const page = collectionParams(await searchParams).page;
  return {
    title: t("staticPages.corrections.title"),
    description: t("staticPages.corrections.intro"),
    alternates: { canonical: `/${language}/corrections`, languages: { "ar-KW": "/ar/corrections", "en-US": "/en/corrections", "x-default": "/ar/corrections" } },
    ...(page > 1 ? { robots: { index: false, follow: true } } : {}),
  };
}
