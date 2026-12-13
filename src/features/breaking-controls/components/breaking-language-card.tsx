"use client";

import Link from "next/link";
import { Megaphone, Siren, Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { BreakingLanguage } from "@/shared/contracts/breaking.contract";
import { useCurrentBreaking } from "../hooks/use-breaking";
import { useMinuteClock } from "../hooks/use-minute-clock";
import { isOnAt, kuwaitTime } from "../lib/breaking-time";
import { BreakingBannerControls } from "./breaking-banner-controls";

/** One language on the banner screen (spec 06 §8.2): the banner on now with its controls, or "none" and the ways to start one. */
export function BreakingLanguageCard({ language }: { language: BreakingLanguage }) {
  const { t, i18n } = useTranslation();
  const now = useMinuteClock();
  const { data: current, isPending, isError, refetch } = useCurrentBreaking(language);
  const title = t(`breaking.languages.${language}`);
  const on = current && isOnAt(current, now) ? current : null;

  let body;
  if (isPending) body = <Skeleton className="h-28 w-full sm:col-span-2" />;
  else if (isError)
    body = (
      <div className="flex flex-col items-start gap-2 sm:col-span-2">
        <p className="text-sm text-destructive">{t("breaking.screen.loadError")}</p>
        <Button type="button" variant="outline" className="min-h-11" onClick={() => void refetch()}>
          {t("breaking.screen.retry")}
        </Button>
      </div>
    );
  else if (on)
    body = (
      <div className="flex flex-col gap-3 rounded-lg border border-destructive p-4 sm:col-span-2">
        <span className="text-xs font-semibold text-destructive">{t("breaking.screen.onNow")}</span>
        {on.href ? (
          <a href={on.href} target="_blank" rel="noreferrer" lang={language} dir={language === "ar" ? "rtl" : "ltr"} className="inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline">
            {on.headline ?? t("breaking.screen.noHeadline")}
          </a>
        ) : (
          <span className="font-semibold">{on.headline ?? t("breaking.screen.noHeadline")}</span>
        )}
        <span className="text-sm text-muted-foreground">{t("breaking.screen.started", { time: kuwaitTime(on.startsAt, i18n.language === "en" ? "en" : "ar") })}</span>
        <BreakingBannerControls alert={on} />
      </div>
    );
  else
    body = (
      <div className="flex flex-col gap-3 sm:col-span-2">
        <p className="flex items-center gap-2 rounded-lg bg-muted px-4 py-3 text-sm">
          <Megaphone className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          {t("breaking.screen.none")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="destructive" className="min-h-11">
            <Link href="/dashboard/articles/quick">
              <Zap className="size-4" aria-hidden />
              {t("breaking.screen.publishBreaking")}
            </Link>
          </Button>
          <Button asChild variant="outline" className="min-h-11">
            <Link href={`/dashboard/breaking/new?language=${language}`}>{t("breaking.screen.showBanner")}</Link>
          </Button>
        </div>
      </div>
    );

  return (
    <section aria-label={title}>
      <FormCard title={title} icon={<Siren className="size-4 text-destructive" aria-hidden />}>
        {body}
      </FormCard>
    </section>
  );
}
