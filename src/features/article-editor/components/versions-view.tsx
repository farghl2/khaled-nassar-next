"use client";

import { useState } from "react";
import { History, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useRestoreVersion, useVersions } from "../hooks/use-live-actions";
import type { ArticleLanguage } from "../types/article-editor.types";
import { VersionCompare } from "./version-compare";

/** Versions of one language (A-ART-05): pick two to compare, restore one into the working copy. */
export function VersionsView({ id, language }: { id: string; language: ArticleLanguage }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { data, isPending, isError, refetch } = useVersions(id, language);
  const restore = useRestoreVersion(id, language);
  const [picked, setPicked] = useState<string[]>([]);
  const [confirming, setConfirming] = useState<string | null>(null);
  const toggle = (revisionId: string) => setPicked((current) => (current.includes(revisionId) ? current.filter((x) => x !== revisionId) : [...current.slice(-1), revisionId]));
  const format = (iso: string) => new Intl.DateTimeFormat(i18n.language === "en" ? "en-US" : "ar-KW-u-nu-latn", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kuwait" }).format(new Date(iso));

  if (isPending) return <Skeleton className="h-64 w-full rounded-lg" aria-busy="true" />;
  if (isError) return <Button type="button" onClick={() => void refetch()}>{t("articles.actions.retry")}</Button>;
  if (data.length === 0) return <p className="flex items-center gap-2 rounded-lg border border-dashed border-border p-6 text-muted-foreground"><History className="size-4" aria-hidden />{t("versions.empty")}</p>;
  const [older, newer] = picked.map((pid) => data.find((r) => r.id === pid)!).sort((a, b) => a.version - b.version);

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted-foreground">{t("versions.pickTwo")}</p>
      <ul className="flex flex-col gap-2">
        {data.map((revision) => (
          <li key={revision.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3">
            <label className="flex min-h-11 flex-1 items-center gap-3">
              <input type="checkbox" className="size-5" checked={picked.includes(revision.id)} onChange={() => toggle(revision.id)} />
              <span className="font-semibold">{t("versions.version", { n: revision.version })}</span>
              <span className="rounded-full bg-muted px-2 text-xs">{t(`versions.kinds.${revision.kind}`)}</span>
              <span className="text-sm text-muted-foreground">{format(revision.createdAt)}</span>
              {revision.note ? <span className="text-sm">{revision.note}</span> : null}
            </label>
            {confirming === revision.id ? (
              <span className="flex flex-wrap items-center gap-2 text-sm">
                {t("versions.confirmRestore")}
                <Button type="button" size="sm" className="min-h-11" disabled={restore.isPending} onClick={() => restore.mutate(revision.id, { onSuccess: () => router.push(`/dashboard/articles/${id}/${language}`) })}>{t("versions.restore")}</Button>
                <Button type="button" size="sm" variant="outline" className="min-h-11" onClick={() => setConfirming(null)}>{t("publishing.actions.cancel")}</Button>
              </span>
            ) : (
              <Button type="button" size="sm" variant="outline" className="min-h-11" onClick={() => setConfirming(revision.id)}>
                <RotateCcw className="size-4" aria-hidden />{t("versions.restore")}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {older && newer ? <VersionCompare older={older} newer={newer} /> : null}
    </div>
  );
}
