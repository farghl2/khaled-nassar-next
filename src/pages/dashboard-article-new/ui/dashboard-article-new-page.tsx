"use client";

import Link from "next/link";
import { ChevronRight, PenLine } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { NewArticleForm } from "@/features/articles-list";

export function DashboardArticleNewPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  const canBreaking = Boolean(actor?.isOwner || actor?.permissions.includes("breaking"));
  return (
    <Can permission="draft" fallback={<NoAccessScreen />}>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <Link href="/dashboard/articles" className="inline-flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
          {t("articles.title")}
        </Link>
        <header>
          <h1 className="flex items-center gap-2.5 font-display text-2xl font-bold"><PenLine className="size-6 text-primary" aria-hidden />{t("articles.newTitle")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("articles.newSubtitle")}</p>
        </header>
        <NewArticleForm canBreaking={canBreaking} />
      </div>
    </Can>
  );
}
