import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { cacheLife, cacheTag } from "next/cache";
import { ArticleCardList } from "@/features/article-cards";
import { useCases } from "@/server/composition/composition-root";
import { isLanguage, type Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";

async function latest(language: Language) {
  "use cache";
  cacheLife("hours");
  cacheTag(`articles:list:${language}`);
  return (await useCases.listPublishedArticles().execute({ language, pageSize: 5 })).items;
}

type Props = { params: Promise<{ language: string }> };

async function Page({ params, variant }: Props & { variant: "gone" | "missing" }) {
  const { language: raw } = await params;
  const language: Language = isLanguage(raw) ? raw : "ar";
  const { t } = createI18n(language);
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-12">
      <h1 className="font-display text-3xl font-bold">{t(`article.${variant}.title`)}</h1>
      <p className="text-muted-foreground">{t(`article.${variant}.text`)}</p>
      <Link href={`/${language}`} className="inline-flex min-h-11 w-fit items-center rounded-md bg-primary px-4 font-semibold text-primary-foreground">{t(`article.${variant}.home`)}</Link>
      <Suspense fallback={null}>
        <LatestArticles language={language} variant={variant} />
      </Suspense>
    </main>
  );
}

/**
 * The latest articles load when the page is requested, not while building: the build has no
 * database (CI, Docker), and a list frozen at build time would be out of date anyway.
 */
async function LatestArticles({ language, variant }: { language: Language; variant: "gone" | "missing" }) {
  await connection();
  const { t } = createI18n(language);
  const cards = await latest(language);
  if (!cards.length) return null;
  return (
    <section>
      <h2 className="mb-2 font-display text-xl font-bold">{t(`article.${variant}.latest`)}</h2>
      <ArticleCardList cards={cards} labels={{ minRead: (count) => t("article.minRead", { count }), sponsoredBy: t("article.sponsoredBy") }} />
    </section>
  );
}

/** "This article is no longer available" (A-ART-03): proxy.ts rewrites removed articles here with status 410. */
export function ArticleGonePage(props: Props) {
  return <Page {...props} variant="gone" />;
}

/** An article URL that never existed (F-R01): proxy.ts rewrites here with status 404, with search and the latest articles. */
export function ArticleMissingPage(props: Props) {
  return <Page {...props} variant="missing" />;
}
