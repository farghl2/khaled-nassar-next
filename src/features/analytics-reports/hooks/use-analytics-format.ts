"use client";

import { useTranslation } from "react-i18next";
import { formatCount, formatDuration, formatPercent } from "@/shared/lib/format-number";
import type { SourceGroup } from "@/shared/vocabulary/analytics";

/** Numbers and names the reports share: counts, percents, durations, source groups and buckets. */
export function useAnalyticsFormat() {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  return {
    t,
    language,
    count: (value: number | null | undefined) => (value === null || value === undefined ? "—" : formatCount(value, language)),
    percent: (value: number) => formatPercent(value, language),
    duration: (value: number | null | undefined) => (value === null || value === undefined ? "—" : formatDuration(value)),
    group: (group: SourceGroup) => t(`analytics.groups.${group}`),
    /** "2026-12-18T09" → "18 Dec 09:00"; days and weeks as they come. */
    bucket: (bucket: string) => {
      const hour = /^(\d{4}-\d{2}-\d{2})T(\d{2})$/.exec(bucket);
      if (hour) return `${new Date(`${hour[1]}T00:00:00Z`).toLocaleDateString(language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" })} ${hour[2]}:00`;
      if (/^\d{4}-\d{2}-\d{2}$/.test(bucket)) return new Date(`${bucket}T00:00:00Z`).toLocaleDateString(language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
      return bucket;
    },
  };
}
