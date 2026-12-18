import type { Metadata } from "next";
import { Suspense } from "react";
import { ArticleView } from "@/features/article-reader";
import { useCases } from "@/server/composition/composition-root";
import { isLanguage } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";

type Params = { language: string; token: string };

export const articlePreviewMetadata: Metadata = { robots: { index: false, follow: false } };

async function Preview({ language, token }: Params) {
  const view = await useCases.getPreview().execute({ token });
  const { t } = createI18n(isLanguage(language) ? language : "ar");
  if (!view) return <p className="mx-auto max-w-2xl px-4 py-16 text-lg">{t("article.preview.expired")}</p>;
  return (
    <>
      <p className="bg-warning-soft px-4 py-2 text-center text-sm font-semibold text-warning">{t("article.preview.ribbon")}</p>
      <ArticleView view={view} url="" preview />
    </>
  );
}

/** The secret preview (A-ART-04): no sign-in, never cached, never indexed. */
export function ArticlePreviewPage({ params }: { params: Promise<Params> }) {
  return (
    <main>
      <Suspense fallback={<div className="h-dvh animate-pulse" aria-busy="true" />}>{params.then((value) => <Preview {...value} />)}</Suspense>
    </main>
  );
}
