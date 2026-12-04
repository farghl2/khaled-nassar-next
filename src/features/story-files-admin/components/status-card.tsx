"use client";

import { CheckCircle2, Circle, ExternalLink, FolderCheck, FolderX, RotateCw, Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { StoryFileEditorViewDto } from "@/shared/contracts/story-files.contract";
import { useFileMutation } from "../hooks/use-story-files";
import { storyFilesService } from "../services/story-files.service";

/** Readiness and the one status action that fits (spec 05 §8 "Status card"). */
export function StatusCard({ file }: { file: StoryFileEditorViewDto }) {
  const { t } = useTranslation();
  const status = useFileMutation(file.id, (action: "makePublic" | "close" | "reopen") => storyFilesService.changeStatus(file.id, action), "storyFiles.toasts.statusChanged");
  const items = [
    { key: "slug", ok: file.readiness.slug },
    { key: "image", ok: file.readiness.image },
    { key: "ar", ok: file.readiness.ar },
    { key: "en", ok: file.readiness.en },
  ] as const;
  const ready = file.readiness.slug && file.readiness.image && (file.readiness.ar || file.readiness.en);

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4" aria-labelledby="file-status-title">
      <h2 id="file-status-title" className="font-semibold">{t("storyFiles.cards.status")}</h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.key} className="flex items-center gap-2 text-sm">
            {item.ok ? <CheckCircle2 className="size-4 text-success" aria-hidden /> : <Circle className="size-4 text-muted-foreground" aria-hidden />}
            <span>{t(`storyFiles.readiness.${item.key}`)}</span>
            <span className="sr-only">{item.ok ? t("storyFiles.readiness.done") : t("storyFiles.readiness.missing")}</span>
          </li>
        ))}
      </ul>
      {file.status !== "draft" ? (
        <p className="text-sm text-muted-foreground">
          {file.readiness.listedIn.length > 0
            ? t("storyFiles.readiness.listedIn", { languages: file.readiness.listedIn.map((language) => t(`storyFiles.languages.${language}`)).join("، ") })
            : t("storyFiles.readiness.notListed")}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">{t("storyFiles.readiness.draftHint")}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {file.status === "draft" ? (
          <Button className="min-h-11" disabled={!ready || status.isPending} onClick={() => status.mutate("makePublic")}>
            <Send className="size-4" aria-hidden />
            {t("storyFiles.actions.makePublic")}
          </Button>
        ) : file.status === "active" ? (
          <Button variant="outline" className="min-h-11" disabled={status.isPending} onClick={() => status.mutate("close")}>
            <FolderX className="size-4" aria-hidden />
            {t("storyFiles.actions.close")}
          </Button>
        ) : (
          <Button variant="outline" className="min-h-11" disabled={status.isPending} onClick={() => status.mutate("reopen")}>
            <FolderCheck className="size-4" aria-hidden />
            {t("storyFiles.actions.reopen")}
          </Button>
        )}
        {file.slug
          ? file.readiness.listedIn.map((language) => (
              <Button key={language} asChild variant="ghost" className="min-h-11">
                <a href={`/${language}/files/${file.slug}`} target="_blank" rel="noreferrer">
                  <ExternalLink className="size-4" aria-hidden />
                  {t("storyFiles.actions.viewOnSite", { language: t(`storyFiles.languages.${language}`) })}
                </a>
              </Button>
            ))
          : null}
      </div>
    </section>
  );
}

/** "Readers may still see the old version" with "Try again" (F-S03). */
export function RefreshFailedBanner({ fileId }: { fileId: string }) {
  const { t } = useTranslation();
  const retry = useFileMutation(fileId, () => storyFilesService.changeStatus(fileId, "refresh"), "storyFiles.toasts.refreshed");
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning" role="status">
      <span className="font-semibold">{t("storyFiles.refreshFailed")}</span>
      <Button variant="outline" className="min-h-11" disabled={retry.isPending} onClick={() => retry.mutate(undefined)}>
        <RotateCw className="size-4" aria-hidden />
        {t("storyFiles.retry")}
      </Button>
    </div>
  );
}
