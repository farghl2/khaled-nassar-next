"use client";

import { useTranslation } from "react-i18next";
import { SegmentedControl } from "@/shared/components/common/segmented-control";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { COMPARE_MODES, REPORT_LANGUAGES, REPORT_RANGES } from "@/shared/vocabulary/analytics";
import { useReportQuery } from "../hooks/use-report-query";

/** Period, comparison and language for every report (spec 11 §8); a custom range asks for two days. */
export function ReportToolbar() {
  const { t } = useTranslation();
  const { state, setState } = useReportQuery();
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center">
      <SegmentedControl label={t("analytics.toolbar.range")} options={REPORT_RANGES.map((value) => ({ value, label: t(`analytics.ranges.${value}`) }))} value={state.range} onChange={(range) => void setState({ range })} />
      <SegmentedControl label={t("analytics.toolbar.compare")} options={COMPARE_MODES.map((value) => ({ value, label: t(`analytics.compare.${value}`) }))} value={state.compare} onChange={(compare) => void setState({ compare })} />
      <SegmentedControl label={t("analytics.toolbar.language")} options={REPORT_LANGUAGES.map((value) => ({ value, label: t(`analytics.languages.${value}`) }))} value={state.language} onChange={(language) => void setState({ language })} />
      {state.range === "custom" ? (
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor="analytics-from">{t("analytics.toolbar.from")}</Label>
            <Input id="analytics-from" type="date" dir="ltr" className="min-h-11 w-40 sm:min-h-9" value={state.from ?? ""} onChange={(event) => void setState({ from: event.target.value || null })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="analytics-to">{t("analytics.toolbar.to")}</Label>
            <Input id="analytics-to" type="date" dir="ltr" className="min-h-11 w-40 sm:min-h-9" value={state.to ?? ""} onChange={(event) => void setState({ to: event.target.value || null })} />
          </div>
        </div>
      ) : null}
      {state.range === "today" ? <p className="text-xs text-muted-foreground">{t("analytics.toolbar.partial")}</p> : null}
    </div>
  );
}
