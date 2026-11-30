"use client";

import Link from "next/link";
import { ArrowRight, Images, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { MediaLibraryView } from "@/features/media-library";
import { Button } from "@/shared/components/ui/button";

export function MediaLibraryPage() {
  const { t } = useTranslation();

  return (
    <Can permission="media" fallback={<NoAccessScreen />}>
      <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 px-4 py-10">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <h1 className="flex items-center gap-2.5 font-display text-2xl font-bold sm:text-3xl">
              <Images className="size-7 text-primary" aria-hidden />
              {t("media.title")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t("media.subtitle")}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard">
                <ArrowRight className="size-4 rtl:rotate-0 ltr:rotate-180" aria-hidden />
                {t("dashboard.backToDashboard")}
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/dashboard/media/new">
                <Plus className="size-4" aria-hidden />
                {t("media.actions.upload")}
              </Link>
            </Button>
          </div>
        </header>
        <MediaLibraryView />
      </main>
    </Can>
  );
}
