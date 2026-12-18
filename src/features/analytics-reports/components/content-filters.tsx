"use client";

import { useTranslation } from "react-i18next";
import { Label } from "@/shared/components/ui/label";
import type { ContentReportDto } from "@/shared/contracts/analytics.contract";
import { useContentQuery } from "../hooks/use-report-query";

type Filters = NonNullable<ContentReportDto["data"]>["filters"];
const select = "min-h-11 w-full rounded-md border border-input bg-card px-2 text-sm sm:min-h-9";

/** Section, type and story file filters for the content table; choosing one goes back to page 1. */
export function ContentFilters({ filters }: { filters: Filters | undefined }) {
  const { t } = useTranslation();
  const { content, setContent } = useContentQuery();
  const choose = (patch: Partial<{ section: string | null; type: string | null; storyFile: string | null }>) => void setContent({ ...patch, page: 1 });
  return (
    <div className="grid gap-3 rounded-xl border border-border bg-card p-3 sm:grid-cols-3">
      <div className="space-y-1">
        <Label htmlFor="filter-section">{t("analytics.table.section")}</Label>
        <select id="filter-section" className={select} value={content.section ?? ""} onChange={(event) => choose({ section: event.target.value || null })}>
          <option value="">{t("analytics.content.all")}</option>
          {(filters?.sections ?? []).map((section) => (
            <option key={section.slug} value={section.slug}>{section.name}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="filter-type">{t("analytics.table.type")}</Label>
        <select id="filter-type" className={select} value={content.type ?? ""} onChange={(event) => choose({ type: event.target.value || null })}>
          <option value="">{t("analytics.content.all")}</option>
          {(filters?.types ?? []).map((type) => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="filter-file">{t("analytics.table.storyFile")}</Label>
        <select id="filter-file" className={select} value={content.storyFile ?? ""} onChange={(event) => choose({ storyFile: event.target.value || null })}>
          <option value="">{t("analytics.content.all")}</option>
          {(filters?.storyFiles ?? []).map((file) => (
            <option key={file.slug} value={file.slug}>{file.name}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
