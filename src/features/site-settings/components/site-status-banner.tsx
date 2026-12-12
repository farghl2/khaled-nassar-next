"use client";

import Link from "next/link";
import { EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSiteStatus } from "../hooks/use-site-settings";

/**
 * A red banner on every dashboard page while the public site is hidden from search engines (spec 08 §8.1):
 * by the SEO setting, or because this copy isn't production.
 */
export function SiteStatusBanner({ canEditSeo }: { canEditSeo: boolean }) {
  const { t } = useTranslation();
  const { data } = useSiteStatus();
  if (!data?.hiddenFromSearch) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground lg:px-7">
      <EyeOff className="size-4 shrink-0" aria-hidden />
      <span>{data.reason === "not_production" ? t("settings.status.notProduction") : t("settings.status.hidden")}</span>
      {data.reason === "setting" && canEditSeo ? (
        <Link href="/dashboard/settings/seo" className="inline-flex min-h-11 items-center underline underline-offset-4">
          {t("settings.status.openSeo")}
        </Link>
      ) : null}
    </div>
  );
}
