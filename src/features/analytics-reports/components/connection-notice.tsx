"use client";

import Link from "next/link";
import { CloudOff, History, PlugZap } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ReportSourceDto } from "@/shared/contracts/analytics.contract";

const GOOGLE_SETTINGS = "/dashboard/settings/integrations";

/**
 * What a report's Google part is missing (spec 11 §8): not connected, a stale answer, Google failing, or a
 * custom dimension to create. Platform numbers still show under it.
 */
export function ConnectionNotice({ sources }: { sources: readonly ReportSourceDto[] | undefined }) {
  const { t, i18n } = useTranslation();
  const google = sources?.find((source) => source.kind !== "platform" && source.kind !== "manual" && source.status !== "ok");
  if (!google) return null;
  const link = (
    <Link href={GOOGLE_SETTINGS} className="inline-flex min-h-11 items-center font-semibold text-primary underline sm:min-h-0">
      {t("analytics.notice.openSettings")}
    </Link>
  );
  const box = "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border p-3 text-sm";
  if (google.status === "stale")
    return (
      <p role="status" className={`${box} border-warning/40 bg-warning-soft`}>
        <History className="size-4 shrink-0 text-warning" aria-hidden />
        {t("analytics.notice.stale", { time: google.asOf ? new Date(google.asOf).toLocaleString(i18n.language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kuwait" }) : "" })}
      </p>
    );
  if (google.status === "waiting_for_dimension")
    return (
      <div role="status" className={`${box} border-warning/40 bg-warning-soft`}>
        <PlugZap className="size-4 shrink-0 text-warning" aria-hidden />
        <span>{t("analytics.notice.dimensions")}</span>
        <code dir="ltr" className="rounded bg-card px-1.5 text-xs">{(google.missingDimensions ?? []).join(", ")}</code>
        {link}
      </div>
    );
  return (
    <div role="status" className={`${box} border-border bg-muted`}>
      <CloudOff className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span>{google.status === "not_connected" ? t("analytics.notice.notConnected") : t("analytics.notice.failing")}</span>
      {link}
    </div>
  );
}
