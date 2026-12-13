import type { Metadata } from "next";
import { BriefEmpty, briefPath } from "@/features/brief-reader";
import { loadBriefArchive, loadPublicBrief } from "@/server/composition/public-brief";
import { loadSharingDefaults } from "@/server/composition/public-site-frame";
import { createI18n } from "@/shared/i18n/create-i18n";
import { briefMetadata } from "../model/brief-metadata";
import { languageOrNotFound, type BriefParams } from "../model/params";
import { BriefArticle } from "./brief-article";

/** /{language}/brief (R-BRIEF-01): today's brief, else the latest with its date and "comes out at 7:00" (F-R05 B1). */
export async function BriefTodayPage({ params }: { params: BriefParams }) {
  const language = languageOrNotFound((await params).language);
  const [{ brief, usualTime }, archive, sharing] = await Promise.all([loadPublicBrief(language, null), loadBriefArchive(language, 1), loadSharingDefaults()]);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-4 py-8">
      {brief ? (
        <BriefArticle language={language} brief={brief} comesOutAt={brief.isToday ? null : usualTime} recent={archive.items} />
      ) : (
        <BriefEmpty language={language} whatsappChannel={sharing.whatsappChannel[language]} />
      )}
    </main>
  );
}

export async function generateBriefTodayMetadata({ params }: { params: BriefParams }): Promise<Metadata> {
  const language = languageOrNotFound((await params).language);
  const { t } = createI18n(language);
  const { brief } = await loadPublicBrief(language, null);
  const canonical = brief ? briefPath(language, brief.briefDate) : `/${language}/brief`;
  return briefMetadata({ language, title: t("brief.title"), description: t("brief.intro"), canonical, indexable: brief !== null });
}
