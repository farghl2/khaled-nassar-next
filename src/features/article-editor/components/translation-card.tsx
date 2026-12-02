"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Languages, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { useAddTranslation } from "../hooks/use-live-actions";
import type { ArticleEditorView, ArticleLanguage } from "../types/article-editor.types";

/** The Translation card (A-ART-02, F-J05): open the other language, or add it as a linked draft. */
export function TranslationCard({ article, language, showOriginal, onToggleOriginal }: { article: ArticleEditorView; language: ArticleLanguage; showOriginal: boolean; onToggleOriginal: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const add = useAddTranslation(article.id);
  const otherLanguage: ArticleLanguage = language === "ar" ? "en" : "ar";
  const other = article.translations.find((item) => item.language === otherLanguage);
  return (
    <details open className="rounded-lg border border-border bg-card">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 p-4 font-semibold"><Languages className="size-4 text-primary" aria-hidden />{t("editor.cards.translation")}</summary>
      <div className="flex flex-col gap-3 px-4 pb-4">
        <p className="text-xs text-muted-foreground">{t("editor.translation.sharedSlug")}</p>
        {other ? (
          <>
            <Button asChild variant="outline" className="min-h-11">
              <Link href={`/dashboard/articles/${article.id}/${otherLanguage}`}>{t(`editor.translation.open.${otherLanguage}`)} · {t(`articles.statuses.${other.status}`)}</Link>
            </Button>
            {other.copy.title ? (
              <Button type="button" variant="ghost" className="min-h-11" aria-pressed={showOriginal} onClick={onToggleOriginal}>
                {showOriginal ? t("editor.translation.hideOriginal") : t("editor.translation.showOriginal")}
              </Button>
            ) : null}
          </>
        ) : article.can.translate ? (
          <Button type="button" className="min-h-11" disabled={add.isPending} onClick={() => add.mutate(otherLanguage, { onSuccess: () => router.push(`/dashboard/articles/${article.id}/${otherLanguage}`) })}>
            <Plus className="size-4" aria-hidden />{t(`editor.translation.add.${otherLanguage}`)}
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">{t("editor.translation.none")}</p>
        )}
      </div>
    </details>
  );
}
