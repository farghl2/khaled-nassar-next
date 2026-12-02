"use client";

import Link from "next/link";
import { ChevronRight, ListChecks } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { ChecklistSettings } from "@/features/article-editor";

export function DashboardArticleChecklistPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  if (!actor) return null;
  if (!actor.isOwner) return <NoAccessScreen />;
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-4 py-8">
      <Link href="/dashboard/articles" className="inline-flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
        {t("articles.title")}
      </Link>
      <header>
        <h1 className="flex items-center gap-2.5 font-display text-2xl font-bold"><ListChecks className="size-6 text-primary" aria-hidden />{t("checklist.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("checklist.subtitle")}</p>
      </header>
      <ChecklistSettings />
    </main>
  );
}
