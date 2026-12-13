import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { briefPath, formatBriefDay } from "@/features/brief-reader";
import { loadBriefArchive, loadPublicBrief } from "@/server/composition/public-brief";
import { createI18n } from "@/shared/i18n/create-i18n";
import { isBuildPlaceholder } from "@/shared/routing/build-placeholder";
import { briefMetadata } from "../model/brief-metadata";
import { languageOrNotFound, looksLikeDay, type BriefDayParams } from "../model/params";
import { BriefArticle } from "./brief-article";

/** The public brief of the URL's day, or not found (the segment's not-found page lists the archive, F-R05 B2). */
async function resolveBrief(params: BriefDayParams) {
  const { language: raw, date } = await params;
  const language = languageOrNotFound(raw);
  // The build placeholder answers not found before any read (ADR 015).
  if (isBuildPlaceholder(date) || !looksLikeDay(date)) notFound();
  const { brief } = await loadPublicBrief(language, date);
  if (!brief) notFound();
  return { language, brief };
}

/** /{language}/brief/{yyyy-mm-dd} (R-BRIEF-01). */
export async function BriefDayPage({ params }: { params: BriefDayParams }) {
  const { language, brief } = await resolveBrief(params);
  const archive = await loadBriefArchive(language, 1);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <BriefArticle language={language} brief={brief} comesOutAt={null} recent={archive.items} />
    </main>
  );
}

export async function generateBriefDayMetadata({ params }: { params: BriefDayParams }): Promise<Metadata> {
  const { language, brief } = await resolveBrief(params);
  const { t } = createI18n(language);
  const title = `${t("brief.label")} · ${formatBriefDay(brief.briefDate, language)}`;
  return briefMetadata({ language, title, description: brief.items[0]?.whatHappened ?? t("brief.intro"), canonical: briefPath(language, brief.briefDate), indexable: true });
}
