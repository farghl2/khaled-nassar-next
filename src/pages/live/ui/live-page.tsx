import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { liveJsonLd, LiveUpdatesFeed, type LiveFeedLabels } from "@/features/live-reader";
import { JsonLd } from "@/features/taxonomy-pages";
import { loadPublicLive } from "@/server/composition/public-live";
import { loadPublisherProfile } from "@/server/composition/public-seo";
import { kuwaitDateOf } from "@/shared/lib/reader-events";
import { PageAnalytics } from "@/shared/lib/page-analytics";
import { publicEnv } from "@/shared/config/env";
import { isLanguage, type Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { isBuildPlaceholder } from "@/shared/routing/build-placeholder";

export type LiveParams = Promise<{ language: string; slug: string }>;

const OG_LOCALE: Record<Language, string> = { ar: "ar_KW", en: "en_US" };
const livePath = (language: Language, slug: string) => `/${language}/live/${slug}`;

/** The coverage of the URL, the other language it is written in, or not found (spec 06 §2.13). */
async function resolveLive(params: LiveParams) {
  const { language, slug } = await params;
  if (!isLanguage(language)) notFound();
  // The build placeholder answers not found before any read (ADR 015).
  if (isBuildPlaceholder(slug)) notFound();
  const result = await loadPublicLive(slug, language);
  if (!result) notFound();
  return { language, slug, result };
}

function feedLabels(language: Language): LiveFeedLabels {
  const { t } = createI18n(language);
  return {
    live: t("live.status.live"),
    ended: t("live.status.ended"),
    what: t("live.what"),
    lastUpdated: t("live.lastUpdated", { time: "{time}" }),
    all: t("live.all"),
    keyOnly: t("live.keyOnly"),
    filter: t("live.filter"),
    newUpdates: t("live.newUpdates", { n: "{n}" }),
    offline: t("live.offline"),
    more: t("live.more"),
    noKey: t("live.noKey"),
    key: t("live.key"),
    edited: t("live.edited"),
    photo: t("live.photo"),
  };
}

/** /{language}/live/{slug} (R-LIVE-02): complete HTML with the latest 50 updates; the feed polls for more. */
export async function LivePage({ params }: { params: LiveParams }) {
  const { language, slug, result } = await resolveLive(params);
  const { t } = createI18n(language);
  if (!("live" in result)) {
    const other = result.otherLanguage;
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col items-start gap-4 px-4 py-8">
        <p className="text-lg font-semibold">{t(other === "ar" ? "live.onlyAr" : "live.onlyEn")}</p>
        <Link href={livePath(other, slug)} hrefLang={other} className="inline-flex min-h-11 items-center font-semibold text-primary underline">
          {t("live.openOther")}
        </Link>
      </main>
    );
  }
  const { live } = result;
  const publisher = await loadPublisherProfile(language);
  const data = liveJsonLd({
    siteUrl: publicEnv.NEXT_PUBLIC_SITE_URL,
    path: livePath(language, slug),
    title: live.title,
    description: live.pinnedSummary,
    language,
    startedAt: live.startedAt,
    endedAt: live.endedAt,
    updatedAt: live.version,
    updates: live.updates,
    publisher: publisher.organization,
    author: publisher.person,
  });
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <JsonLd data={data} />
      <PageAnalytics params={{ content_id: `l_${live.id}`, content_type: "live", publish_date: kuwaitDateOf(live.startedAt) }} />
      <LiveUpdatesFeed slug={slug} title={live.title} language={language} initial={live} labels={feedLabels(language)} />
      {live.article ? (
        <p className="text-sm">
          {t("live.fromArticle")}{" "}
          <Link href={`/${language}/articles/${live.article.slug}`} className="font-semibold text-primary underline">
            {live.article.title}
          </Link>
        </p>
      ) : null}
    </main>
  );
}

/** Canonical is the page itself; no hreflang, a coverage is written in one language (spec 06 §1). */
export async function generateLiveMetadata({ params }: { params: LiveParams }): Promise<Metadata> {
  const { language, slug, result } = await resolveLive(params);
  if (!("live" in result)) return { robots: { index: false, follow: true } };
  const { title, pinnedSummary } = result.live;
  const canonical = livePath(language, slug);
  const description = pinnedSummary.slice(0, 160);
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { type: "article", locale: OG_LOCALE[language], url: canonical, title, description },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: true, follow: true },
  };
}
