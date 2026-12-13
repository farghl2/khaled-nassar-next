"use client";

import Link from "next/link";
import { Siren } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { BreakingLanguage } from "@/shared/contracts/breaking.contract";
import { useCurrentBreaking } from "../hooks/use-breaking";
import { BreakingBannerControls } from "./breaking-banner-controls";

/**
 * The quick-publish done screen's banner card (A-QUICK-01, spec 06 §8.1): "the banner is on for 6 hours"
 * with its controls, while the banner shows this article; else a link to the banner screen.
 */
export function ArticleBannerControls({ articleId, language }: { articleId: string; language: BreakingLanguage }) {
  const { t } = useTranslation();
  const { data: current, isPending } = useCurrentBreaking(language);
  if (isPending) return null;
  const ours = current?.isActive && current.articleId === articleId ? current : null;

  return (
    <section aria-labelledby={`banner-controls-${articleId}`} className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <h2 id={`banner-controls-${articleId}`} className="flex items-center gap-2 font-semibold">
        <Siren className="size-4 text-destructive" aria-hidden />
        {ours ? t("breaking.controls.onFor") : t("breaking.controls.notOn")}
      </h2>
      {ours ? (
        <BreakingBannerControls alert={ours} />
      ) : (
        <Link href="/dashboard/breaking" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">
          {t("breaking.screen.title")}
        </Link>
      )}
    </section>
  );
}
