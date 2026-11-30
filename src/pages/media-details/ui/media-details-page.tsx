"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowRight, Images } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { MediaDetailView } from "@/features/media-library";
import { Button } from "@/shared/components/ui/button";

export function MediaDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  const canDelete = Boolean(actor?.isOwner || actor?.permissions.includes("delete"));

  return (
    <Can permission="media" fallback={<NoAccessScreen />}>
      <main className="mx-auto flex min-h-dvh max-w-4xl flex-col gap-6 px-4 py-10">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <h1 className="flex items-center gap-2.5 font-display text-2xl font-bold sm:text-3xl">
            <Images className="size-7 text-primary" aria-hidden />
            {t("media.detailsTitle")}
          </h1>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/media">
              <ArrowRight className="size-4 rtl:rotate-0 ltr:rotate-180" aria-hidden />
              {t("media.backToLibrary")}
            </Link>
          </Button>
        </header>
        <MediaDetailView mediaId={id} canDelete={canDelete} />
      </main>
    </Can>
  );
}
