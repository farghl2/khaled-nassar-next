"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Copy, Download, PenLine } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import type { ShareText } from "../types/quick-publish.types";

/** After a breaking post (A-QUICK-01): the portrait card and WhatsApp text are ready, and the editor is one tap away. */
export function QuickDone({ articleId, language, share, bannerControls, liveCoverageLink, onAnother }: { articleId: string; language: "ar" | "en"; share: ShareText | null; bannerControls?: ReactNode; liveCoverageLink?: ReactNode; onAnother: () => void }) {
  const { t } = useTranslation();
  const copy = async () => {
    if (!share) return;
    try {
      await navigator.clipboard.writeText(share.text);
      toast.success(t("distribution.copied"));
    } catch {
      toast.error(t("distribution.copyFailed"));
    }
  };
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
      <p className="rounded-md bg-success-soft p-3 font-semibold text-success">{t("quickPublish.live")}</p>
      {bannerControls}
      {liveCoverageLink}
      {share ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- our own generated card */}
          <img src={share.cards.portrait} alt={t("distribution.portrait")} width={1080} height={1920} className="mx-auto h-auto w-1/2 rounded-lg" />
          <Button asChild className="min-h-11"><a href={share.cards.portrait} download><Download className="size-4" aria-hidden />{t("quickPublish.downloadCard")}</a></Button>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => void copy()}><Copy className="size-4" aria-hidden />{t("quickPublish.copyWhatsapp")}</Button>
        </>
      ) : null}
      <Button asChild variant="ghost" className="min-h-11"><Link href={`/dashboard/articles/${articleId}/${language}`}><PenLine className="size-4" aria-hidden />{t("quickPublish.addDetails")}</Link></Button>
      <Button type="button" variant="ghost" className="min-h-11" onClick={onAnother}>{t("quickPublish.another")}</Button>
    </div>
  );
}
