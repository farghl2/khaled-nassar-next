"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, Eye, EyeOff, History, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { StoryFileEditorViewDto, TimelineEntryAdminDto } from "@/shared/contracts/story-files.contract";
import { useFileMutation, useToggleEvent } from "../hooks/use-story-files";
import { kuwaitDate } from "../lib/names";
import { storyFilesService } from "../services/story-files.service";

/** The timeline in dashboard order: "Not published yet" first, then newest day first (spec 05 §3.3, §8). */
export function TimelineCard({ file }: { file: StoryFileEditorViewDto }) {
  const { t } = useTranslation();
  const toggle = useToggleEvent(file.id);
  const move = useFileMutation(file.id, ({ eventId, direction }: { eventId: string; direction: "up" | "down" }) => storyFilesService.moveEvent(file.id, eventId, direction));
  const remove = useFileMutation(file.id, (eventId: string) => storyFilesService.removeEvent(file.id, eventId), "storyFiles.toasts.eventRemoved");

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4" aria-labelledby="file-timeline-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="file-timeline-title" className="flex items-center gap-2 font-semibold">
          <History className="size-4 text-primary" aria-hidden />
          {t("storyFiles.cards.timeline")}
        </h2>
        <Button asChild variant="outline" className="min-h-11">
          <Link href={`/dashboard/files/${file.id}/events/new`}><Plus className="size-4" aria-hidden />{t("storyFiles.timeline.add")}</Link>
        </Button>
      </div>
      {file.timeline.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("storyFiles.timeline.empty")}</p>
      ) : (
        <ol className="divide-y divide-border rounded-lg border border-border">
          {file.timeline.map((entry) => (
            <TimelineRow
              key={entry.id}
              fileId={file.id}
              entry={entry}
              busy={move.isPending}
              onToggle={(change) => toggle.mutate({ eventId: entry.id, change })}
              onMove={(direction) => move.mutate({ eventId: entry.id, direction })}
              onRemove={() => remove.mutate(entry.id)}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

interface TimelineRowProps {
  fileId: string;
  entry: TimelineEntryAdminDto;
  busy: boolean;
  onToggle: (change: { isKey?: boolean; isHidden?: boolean }) => void;
  onMove: (direction: "up" | "down") => void;
  onRemove: () => void;
}

/** One row: date, line per language, source; Key and Hidden toggles; up/down within its day. Stacks on phones. */
function TimelineRow({ fileId, entry, busy, onToggle, onMove, onRemove }: TimelineRowProps) {
  const { t, i18n } = useTranslation();
  const ui = i18n.language;
  const lineAr = entry.textAr ?? entry.headline?.ar ?? null;
  const lineEn = entry.textEn ?? entry.headline?.en ?? null;
  const label = (ui === "en" ? lineEn || lineAr : lineAr || lineEn) ?? "";
  const toggleClass = "min-h-11 gap-1.5 aria-pressed:bg-primary-soft aria-pressed:text-primary sm:min-h-9";

  return (
    <li className={`flex flex-col gap-2 p-3 ${entry.isHidden ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-sm font-semibold">{entry.date ? kuwaitDate(entry.date, ui) : t("storyFiles.timeline.notPublished")}</span>
        {entry.kind === "linked" ? <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs text-primary">{t("storyFiles.timeline.linked")}</span> : null}
        {entry.isKey ? <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs">{t("storyFiles.timeline.key")}</span> : null}
        {entry.isHidden ? <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{t("storyFiles.timeline.hidden")}</span> : null}
        <span className="text-xs text-muted-foreground">
          {entry.visibleIn.length > 0 ? t("storyFiles.timeline.visibleIn", { languages: entry.visibleIn.map((language) => t(`storyFiles.languages.${language}`)).join("، ") }) : t("storyFiles.timeline.notVisible")}
        </span>
      </div>
      {lineAr ? <p dir="rtl" className="text-sm">{lineAr}</p> : null}
      {lineEn ? <p dir="ltr" className="text-sm">{lineEn}</p> : null}
      {entry.kind === "manual" && (entry.sourceAr || entry.sourceEn || entry.sourceUrl) ? (
        <p className="text-xs text-muted-foreground">{t("storyFiles.timeline.source", { source: (ui === "en" ? entry.sourceEn || entry.sourceAr : entry.sourceAr || entry.sourceEn) ?? entry.sourceUrl })}</p>
      ) : null}
      {entry.kind === "linked" && entry.articleId ? (
        <p className="flex flex-wrap gap-2 text-xs text-muted-foreground">
          {entry.articleStatus.map((status) => (
            <span key={status.language}>{t(`storyFiles.languages.${status.language}`)}: {t(`articles.statuses.${status.status}`, { defaultValue: status.status })}</span>
          ))}
          <Link className="text-primary underline" href={`/dashboard/articles/${entry.articleId}/${entry.articleStatus[0]?.language ?? "ar"}`}>{t("storyFiles.timeline.openArticle")}</Link>
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-1">
        <Button type="button" variant="ghost" className={toggleClass} aria-pressed={entry.isKey} onClick={() => onToggle({ isKey: !entry.isKey })}>
          <Star className="size-4" aria-hidden />
          {t("storyFiles.timeline.keyToggle")}
        </Button>
        <Button type="button" variant="ghost" className={toggleClass} aria-pressed={entry.isHidden} onClick={() => onToggle({ isHidden: !entry.isHidden })}>
          {entry.isHidden ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          {t("storyFiles.timeline.hideToggle")}
        </Button>
        <span className="flex-1" />
        <Button type="button" variant="ghost" size="icon" className="size-11" disabled={!entry.canMoveUp || busy} onClick={() => onMove("up")} aria-label={`${t("storyFiles.moveUp")}: ${label}`}>
          <ArrowUp className="size-4" aria-hidden />
        </Button>
        <Button type="button" variant="ghost" size="icon" className="size-11" disabled={!entry.canMoveDown || busy} onClick={() => onMove("down")} aria-label={`${t("storyFiles.moveDown")}: ${label}`}>
          <ArrowDown className="size-4" aria-hidden />
        </Button>
        <Button asChild variant="ghost" size="icon" className="size-11">
          <Link href={`/dashboard/files/${fileId}/events/${entry.id}`} aria-label={`${t("storyFiles.edit")}: ${label}`}><Pencil className="size-4" aria-hidden /></Link>
        </Button>
        {entry.kind === "manual" ? (
          <Button type="button" variant="ghost" size="icon" className="size-11 text-destructive" onClick={onRemove} aria-label={`${t("storyFiles.remove")}: ${label}`}>
            <Trash2 className="size-4" aria-hidden />
          </Button>
        ) : null}
      </div>
    </li>
  );
}
