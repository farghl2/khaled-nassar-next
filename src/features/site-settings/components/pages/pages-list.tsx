"use client";

import Link from "next/link";
import { FilePlus2, FileText, RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { PageRowDto } from "@/shared/contracts/pages.contract";
import { usePages } from "../../hooks/use-pages";
import { formatWhen } from "../../lib/history-values";
import { PageStatusBadge } from "./page-status-badge";

/** /dashboard/settings/pages (spec 08 §8.1): the built-in pages first, then custom ones; "New page". */
export function PagesList() {
  const { t } = useTranslation();
  const pages = usePages();
  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader
        title={t("settings.groups.pages.title")}
        back={{ href: "/dashboard/settings", label: t("settings.hub.title") }}
        actions={
          <Button asChild className="min-h-11">
            <Link href="/dashboard/settings/pages/new">
              <FilePlus2 className="size-4" aria-hidden />
              {t("settings.pages.new")}
            </Link>
          </Button>
        }
      />
      <p className="text-sm text-muted-foreground">{t("settings.groups.pages.description")}</p>
      {pages.isPending ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          <Skeleton className="h-16 rounded-lg" />
          <Skeleton className="h-16 rounded-lg" />
          <Skeleton className="h-16 rounded-lg" />
        </div>
      ) : pages.isError ? (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
          <p>{t("settings.errors.generic")}</p>
          <Button variant="outline" className="min-h-11" onClick={() => void pages.refetch()}>
            <RotateCw className="size-4" aria-hidden />
            {t("settings.retry")}
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {pages.data.map((page) => (
            <PageRow key={page.id} page={page} />
          ))}
        </ul>
      )}
    </div>
  );
}

function PageRow({ page }: { page: PageRowDto }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === "en" ? "en" : "ar";
  return (
    <li>
      <Link href={`/dashboard/settings/pages/${page.id}`} className="flex min-h-16 items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 hover:border-primary" data-testid="page-row">
        <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2 font-semibold">
            {page.title[language] || page.title.ar || page.title.en}
            {page.isRequired ? <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">{t("settings.pages.required")}</span> : null}
          </span>
          <span className="block truncate text-sm text-muted-foreground" dir="ltr">
            /{language}/{page.slug}
          </span>
          {page.contentUpdatedAt ? (
            <span className="block text-xs text-muted-foreground">
              {t("settings.pages.lastUpdated")} {formatWhen(page.contentUpdatedAt, language)}
            </span>
          ) : null}
        </span>
        <PageStatusBadge status={page.status} hasUnpublishedChanges={page.hasUnpublishedChanges} />
      </Link>
    </li>
  );
}
