"use client";

import Link from "next/link";
import { ListChecks, Newspaper, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { ArticlesListView } from "@/features/articles-list";
import { Button } from "@/shared/components/ui/button";

const LIST = ["viewContent", "draft", "editOwn", "editOthers", "publish"] as const;

export function DashboardArticlesPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  if (!actor) return null;
  const has = (permission: string) => actor.isOwner || actor.permissions.includes(permission);
  if (!LIST.some(has)) return <NoAccessScreen />;
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="flex items-center gap-2.5 font-display text-2xl font-bold sm:text-3xl">
            <Newspaper className="size-7 text-primary" aria-hidden />
            {t("articles.title")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("articles.subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {actor.isOwner ? (
            <Button asChild variant="outline" className="min-h-11"><Link href="/dashboard/articles/checklist"><ListChecks className="size-4" aria-hidden />{t("checklist.title")}</Link></Button>
          ) : null}
          {has("draft") ? (
            <Button asChild className="min-h-11"><Link href="/dashboard/articles/new"><Plus className="size-4" aria-hidden />{t("articles.actions.new")}</Link></Button>
          ) : null}
        </div>
      </header>
      <ArticlesListView canCreate={has("draft")} />
    </main>
  );
}
