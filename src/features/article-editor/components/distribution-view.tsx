"use client";

import { useState } from "react";
import { Copy, Download, ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useSetCardLine, useShareText } from "../hooks/use-live-actions";
import type { ArticleLanguage } from "../types/article-editor.types";

/**
 * Distribute (F-J03, A-ART-08, A-ART-09): live link, portrait and landscape cards to download, the
 * card line, and the WhatsApp channel text to copy. Reachable after publishing and from the article.
 */
export function DistributionView({ id, language }: { id: string; language: ArticleLanguage }) {
  const { t } = useTranslation();
  const { data, isPending, isError } = useShareText(id, language);
  const setLine = useSetCardLine(id, language);
  const [line, setLineValue] = useState("");
  if (isPending) return <Skeleton className="h-96 w-full rounded-lg" aria-busy="true" />;
  if (isError) return <p className="rounded-lg border border-border p-6">{t("distribution.notPublished")}</p>;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data.text);
      toast.success(t("distribution.copied"));
    } catch {
      toast.error(t("distribution.copyFailed"));
    }
  };
  const bust = (url: string) => `${url}&line=${encodeURIComponent(setLine.data?.cardLine ?? "")}`;
  return (
    <div className="flex flex-col gap-6">
      <a href={data.articleUrl} target="_blank" rel="noopener" className="inline-flex min-h-11 w-fit items-center gap-2 font-semibold text-primary"><ExternalLink className="size-4" aria-hidden />{t("distribution.open")}</a>
      <section className="grid gap-4 sm:grid-cols-[1fr_2fr]" aria-label={t("distribution.cards")}>
        {(["portrait", "landscape"] as const).map((size) => (
          <figure key={size} className="flex flex-col gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- a generated PNG from our own route, shown at its own size */}
            <img src={bust(data.cards[size])} alt={t(`distribution.${size}`)} width={size === "portrait" ? 1080 : 1200} height={size === "portrait" ? 1920 : 630} className="h-auto w-full rounded-lg border border-border" />
            <Button asChild variant="outline" className="min-h-11">
              <a href={bust(data.cards[size])} download><Download className="size-4" aria-hidden />{t(`distribution.download.${size}`)}</a>
            </Button>
          </figure>
        ))}
      </section>
      <form className="flex flex-col gap-2" onSubmit={(event) => (event.preventDefault(), setLine.mutate(line.trim() || null))}>
        <label htmlFor="card-line" className="text-sm font-semibold">{t("distribution.cardLine")} <span className="font-normal text-muted-foreground">{t("editor.optional")}</span></label>
        <div className="flex gap-2">
          <Input id="card-line" dir="auto" maxLength={120} className="min-h-11" value={line} placeholder={t("distribution.cardLineHint")} onChange={(e) => setLineValue(e.target.value)} />
          <Button type="submit" className="min-h-11" disabled={setLine.isPending}>{t("distribution.updateCards")}</Button>
        </div>
      </form>
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">{t("distribution.whatsapp")}</h2>
        <pre dir="auto" className="whitespace-pre-wrap rounded-lg bg-muted p-4 font-sans text-sm">{data.text}</pre>
        <Button type="button" className="min-h-11 self-start" onClick={() => void copy()}><Copy className="size-4" aria-hidden />{t("distribution.copy")}</Button>
      </section>
    </div>
  );
}
