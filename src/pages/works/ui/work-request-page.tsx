import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProofreadingRequestForm, type RequestFormLabels } from "@/features/proofreading-request-form";
import { loadAboutWorks } from "@/server/composition/public-works";
import { isLanguage, type Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";

type Props = { params: Promise<{ language: string }> };

/**
 * /{lang}/works/request (R-WORK-03, spec 10 §2.2): the request form on its own page, linked from the works
 * page and About. The page is static; only the form runs in the browser.
 */
export async function WorkRequestPage({ params }: Props) {
  const { language } = await params;
  if (!isLanguage(language)) notFound();
  const { t } = createI18n(language);
  const labels = t("requestForm", { returnObjects: true }) as Omit<RequestFormLabels, "kindNames">;
  const kindNames = t("works.kinds", { returnObjects: true }) as RequestFormLabels["kindNames"];
  const { total } = await loadAboutWorks(language);
  return (
    <main className="site-read flex flex-col gap-5 py-8">
      <header className="flex flex-col gap-2">
        {total > 0 ? (
          <Link href={`/${language}/works`} className="inline-flex min-h-11 w-fit items-center text-sm font-semibold text-primary">
            {t("works.title")}
          </Link>
        ) : null}
        <h1 className="font-display text-3xl font-bold leading-tight">{labels.title}</h1>
        <p className="text-lg text-muted-foreground">{labels.intro}</p>
      </header>
      <ProofreadingRequestForm language={language} labels={{ ...labels, kindNames }} />
    </main>
  );
}

export async function generateWorkRequestMetadata({ params }: Props): Promise<Metadata> {
  const { language } = await params;
  if (!isLanguage(language)) return {};
  const { t } = createI18n(language as Language);
  const path = `/${language}/works/request`;
  return {
    title: t("requestForm.title"),
    description: t("requestForm.intro"),
    alternates: { canonical: path, languages: { "ar-KW": "/ar/works/request", "en-US": "/en/works/request", "x-default": "/ar/works/request" } },
  };
}
