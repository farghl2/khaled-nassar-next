"use client";

import { Suspense, use, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { NewPageForm, PageEditor, PagesList, usePage } from "@/features/site-settings";
import { PageBody } from "@/features/static-pages";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";
import { SettingsScreenState } from "./group-loader";

const guard = (children: ReactNode) => (
  <Can permission="sitePages" fallback={<NoAccessScreen backHref="/dashboard/settings" />}>
    {children}
  </Can>
);

/** /dashboard/settings/pages (spec 08 §8.2). */
export function PagesSettingsPage() {
  return guard(<PagesList />);
}

/** /dashboard/settings/pages/new. */
export function NewPageSettingsPage() {
  return guard(<NewPageForm />);
}

/** /dashboard/settings/pages/[id]. */
export function PageSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return guard(<PageLoader id={id} />);
}

function PageLoader({ id }: { id: string }) {
  const { t } = useTranslation();
  const page = usePage(id);
  const title = t("settings.groups.pages.title");
  if (page.isPending) return <SettingsScreenState title={title} state="loading" onRetry={() => undefined} />;
  if (page.isError) return <SettingsScreenState title={title} state="error" onRetry={() => void page.refetch()} />;
  return <PageEditor key={page.data.id} page={page.data} />;
}

/** /dashboard/settings/pages/[id]/preview?language=ar: the saved working copy as readers would see it. */
export function PagePreviewSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  // The language comes from the query string, which is only known in the browser.
  return guard(
    <Suspense>
      <PagePreview id={id} />
    </Suspense>,
  );
}

function PagePreview({ id }: { id: string }) {
  const { t } = useTranslation();
  const language = useSearchParams()?.get("language") === "en" ? "en" : "ar";
  const page = usePage(id);
  const title = t("settings.pages.preview");
  if (page.isPending) return <SettingsScreenState title={title} state="loading" onRetry={() => undefined} />;
  if (page.isError) return <SettingsScreenState title={title} state="error" onRetry={() => void page.refetch()} />;
  const other = language === "ar" ? "en" : "ar";
  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader
        title={title}
        back={{ href: `/dashboard/settings/pages/${id}`, label: page.data.titleAr || page.data.titleEn }}
        actions={
          <Button asChild variant="outline" className="min-h-11">
            <Link href={`/dashboard/settings/pages/${id}/preview?language=${other}`}>{t(`settings.pages.${other === "ar" ? "arabic" : "english"}`)}</Link>
          </Button>
        }
      />
      <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">{t("settings.pages.previewNote")}</p>
      <article lang={language} dir={language === "ar" ? "rtl" : "ltr"} className="mx-auto flex w-full max-w-[680px] flex-col gap-6 rounded-lg border border-border bg-background p-4">
        <h1 className="font-display text-3xl font-bold">{language === "ar" ? page.data.titleAr : page.data.titleEn}</h1>
        <PageBody blocks={language === "ar" ? page.data.bodyAr : page.data.bodyEn} />
      </article>
    </div>
  );
}
