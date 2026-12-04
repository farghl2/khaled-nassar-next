"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, FolderOpen, Plus, RotateCw, Search, TriangleAlert } from "lucide-react";
import Image from "next/image";
import { useTranslation } from "react-i18next";
import { SegmentedControl } from "@/shared/components/common/segmented-control";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { StoryFileListItemDto } from "@/shared/contracts/story-files.contract";
import { useStoryFileFilters, useStoryFiles } from "../hooks/use-story-files";
import { fileName, kuwaitDate } from "../lib/names";
import { StoryFileStatusBadge } from "./story-file-status-badge";

/** Above this many active files the list suggests closing one (A-FILE-01). */
const MANY_ACTIVE = 6;

/** The story files list (spec 05 §8): status and search in the URL; loading, empty, no results and error states. */
export function StoryFilesView({ canCreate }: { canCreate: boolean }) {
  const { t } = useTranslation();
  const state = useStoryFileFilters();
  const { data, isPending, isError, refetch } = useStoryFiles(state.filters);
  const pages = data ? Math.max(1, Math.ceil(data.meta.total / data.meta.pageSize)) : 1;
  const statuses = [
    { value: "active", label: t("storyFiles.status.active") },
    { value: "draft", label: t("storyFiles.status.draft") },
    { value: "closed", label: t("storyFiles.status.closed") },
    { value: "", label: t("storyFiles.list.all") },
  ];

  let body;
  if (isPending)
    body = (
      <div className="flex flex-col gap-2" aria-busy="true">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-20 w-full rounded-lg" />
        ))}
      </div>
    );
  else if (isError)
    body = (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
        <p>{t("storyFiles.list.loadError")}</p>
        <Button variant="outline" className="min-h-11" onClick={() => void refetch()}>
          <RotateCw className="size-4" aria-hidden />
          {t("storyFiles.retry")}
        </Button>
      </div>
    );
  else if (data.items.length === 0)
    body = (
      <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border bg-card p-10 text-center">
        <FolderOpen className="size-10 text-muted-foreground" aria-hidden />
        <p className="max-w-sm text-muted-foreground">{state.filtered ? t("storyFiles.list.noResults") : t("storyFiles.list.empty")}</p>
        {state.filtered ? (
          <Button variant="outline" className="min-h-11" onClick={state.clear}>{t("storyFiles.list.clearFilters")}</Button>
        ) : canCreate ? (
          <Button asChild className="min-h-11">
            <Link href="/dashboard/files/new"><Plus className="size-4" aria-hidden />{t("storyFiles.new")}</Link>
          </Button>
        ) : null}
      </div>
    );
  else
    body = (
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {data.items.map((file) => (
          <StoryFileRow key={file.id} file={file} />
        ))}
      </ul>
    );

  return (
    <div className="flex flex-col gap-4">
      {data && data.meta.activeCount > MANY_ACTIVE ? (
        <p className="flex items-start gap-2 rounded-xl bg-warning-soft px-4 py-3 text-sm font-semibold text-warning" role="status">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("storyFiles.list.manyActive", { count: data.meta.activeCount })}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-[1_1_16rem]">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" value={state.raw.q} onChange={(event) => state.setSearch(event.target.value)} placeholder={t("storyFiles.list.search")} aria-label={t("storyFiles.list.search")} className="min-h-11 bg-card ps-9" />
        </div>
        <SegmentedControl label={t("storyFiles.list.status")} options={statuses} value={state.raw.status} onChange={state.setStatus} />
      </div>
      {body}
      {data && pages > 1 ? (
        <nav className="flex items-center justify-between gap-2" aria-label={t("storyFiles.list.page", { page: data.meta.page, pages })}>
          <Button variant="outline" className="min-h-11" disabled={data.meta.page <= 1} onClick={() => state.setPage(data.meta.page - 1)}>
            <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
            {t("storyFiles.list.previous")}
          </Button>
          <span className="text-sm text-muted-foreground">{t("storyFiles.list.page", { page: data.meta.page, pages })}</span>
          <Button variant="outline" className="min-h-11" disabled={data.meta.page >= pages} onClick={() => state.setPage(data.meta.page + 1)}>
            {t("storyFiles.list.next")}
            <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}

/** One file: image, name and status, then counts; the whole row opens the file. Wraps on phones. */
function StoryFileRow({ file }: { file: StoryFileListItemDto }) {
  const { t, i18n } = useTranslation();
  const ui = i18n.language;
  return (
    <li className="relative flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-muted/50">
      <div className="size-14 shrink-0 overflow-hidden rounded-md bg-muted" style={file.image?.dominantColor ? { backgroundColor: file.image.dominantColor } : undefined}>
        {file.image ? <Image src={file.image.url} alt="" width={56} height={56} className="size-full object-cover" /> : null}
      </div>
      <div className="min-w-0 flex-[1_1_12rem]">
        <Link href={`/dashboard/files/${file.id}`} className="font-semibold after:absolute after:inset-0 hover:underline">
          {fileName(file, ui) || t("storyFiles.untitled")}
        </Link>
        <p className="text-xs text-muted-foreground">
          {t("storyFiles.list.articles", { count: file.linkedArticles })} · {t("storyFiles.list.updates", { ar: file.updates.ar, en: file.updates.en })}
          {file.lastUpdatedAt ? ` · ${t("storyFiles.list.lastUpdated", { date: kuwaitDate(file.lastUpdatedAt, ui) })}` : ""}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <StoryFileStatusBadge status={file.status} />
        {file.listedIn.map((language) => (
          <span key={language} className="rounded-full border border-border px-2 py-0.5 text-xs">{t(`storyFiles.languages.${language}`)}</span>
        ))}
        {file.refreshFailed ? <span className="rounded-full bg-destructive-soft px-2 py-0.5 text-xs text-destructive">{t("storyFiles.list.refreshFailed")}</span> : null}
      </div>
    </li>
  );
}
