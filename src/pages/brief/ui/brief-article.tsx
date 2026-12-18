import { briefJsonLd, briefPath, BriefPageView, formatBriefDay, type BriefArchiveEntry, type PublicBriefPageView } from "@/features/brief-reader";
import { JsonLd } from "@/features/taxonomy-pages";
import { loadPublisherProfile } from "@/server/composition/public-seo";
import { loadSharingDefaults } from "@/server/composition/public-site-frame";
import { publicEnv } from "@/shared/config/env";
import type { Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { PageAnalytics } from "@/shared/lib/page-analytics";

type Props = { language: Language; brief: PublicBriefPageView; comesOutAt: string | null; recent: readonly BriefArchiveEntry[] };

/** A brief with its NewsArticle data (spec 06 §2.14) and the WhatsApp channel from the Social settings. */
export async function BriefArticle({ language, brief, comesOutAt, recent }: Props) {
  const { t } = createI18n(language);
  const [publisher, sharing] = await Promise.all([loadPublisherProfile(language), loadSharingDefaults()]);
  const headline = `${t("brief.label")} · ${formatBriefDay(brief.briefDate, language)}`;
  const data = briefJsonLd({ siteUrl: publicEnv.NEXT_PUBLIC_SITE_URL, path: briefPath(language, brief.briefDate), headline, description: t("brief.intro"), brief, publisher: publisher.organization, author: publisher.person });
  return (
    <>
      <JsonLd data={data} />
      <PageAnalytics params={{ content_id: `brief:${language}:${brief.briefDate}`, content_type: "brief", publish_date: brief.briefDate }} />
      <BriefPageView brief={brief} language={language} comesOutAt={comesOutAt} whatsappChannel={sharing.whatsappChannel[language]} recent={recent} />
    </>
  );
}
