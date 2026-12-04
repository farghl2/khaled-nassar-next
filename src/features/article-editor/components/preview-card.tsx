"use client";

import { Eye, Link2, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { usePreviewLinks } from "../hooks/use-live-actions";
import type { ArticleLanguage } from "../types/article-editor.types";

/** Secret preview links (A-ART-04): valid 24 hours, shown once to copy, revocable. */
export function PreviewCard({ id, language }: { id: string; language: ArticleLanguage }) {
  const { t } = useTranslation();
  const { list, create, revoke } = usePreviewLinks(id, language);
  const [url, setUrl] = useState<string | null>(null);
  return (
    <details className="rounded-lg border border-border bg-card">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 p-4 font-semibold"><Eye className="size-4 text-primary" aria-hidden />{t("editor.preview.title")}</summary>
      <div className="flex flex-col gap-3 px-4 pb-4">
        <p className="text-xs text-muted-foreground">{t("editor.preview.hint")}</p>
        <Button type="button" variant="outline" className="min-h-11" disabled={create.isPending} onClick={() => create.mutate(undefined, { onSuccess: (link) => setUrl(link.url) })}>
          <Link2 className="size-4" aria-hidden />{t("editor.preview.create")}
        </Button>
        {url ? (
          <div className="flex gap-2">
            <Input readOnly dir="ltr" className="ltr min-h-11" value={url} aria-label={t("editor.preview.title")} onFocus={(e) => e.target.select()} />
            <Button type="button" className="min-h-11" onClick={() => void navigator.clipboard?.writeText(url)}>{t("editor.preview.copy")}</Button>
          </div>
        ) : null}
        {list.data?.length ? (
          <ul className="flex flex-col gap-1 text-sm">
            {list.data.map((link) => (
              <li key={link.id} className="flex items-center justify-between gap-2">
                <span>{t("editor.preview.until", { time: new Date(link.expiresAt).toLocaleString("en-GB", { timeZone: "Asia/Kuwait" }) })}</span>
                <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={t("editor.preview.revoke")} onClick={() => revoke.mutate(link.id)}><X className="size-4" aria-hidden /></Button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </details>
  );
}
