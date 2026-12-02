"use client";

import Link from "next/link";
import { PenLine } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { ARTICLE_TYPE_LABELS } from "@/shared/vocabulary/article-types";
import type { ArticleListItem } from "../types/articles-list.types";
import { ArticleStatusBadge } from "./article-status-badge";

function formatDate(value: string | null, language: string): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat(language === "ar" ? "ar-KW-u-nu-latn" : "en-US", { dateStyle: "medium", timeZone: "Asia/Kuwait" }).format(new Date(value));
}

/** One article: a card on phones, a row on desktop. The whole headline is the link to the editor. */
export function ArticleListRow({ item }: { item: ArticleListItem }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === "en" ? "en" : "ar";
  const main = item.translations.find((tr) => tr.language === language) ?? item.translations[0];
  const missing = item.translations.length < 2;
  const href = `/dashboard/articles/${item.id}/${main?.language ?? "ar"}`;
  return (
    <li className="grid gap-2 rounded-lg border border-border bg-card p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center sm:gap-4">
      <div className="min-w-0">
        {item.type ? <span className="text-xs font-semibold text-accent-strong">{ARTICLE_TYPE_LABELS[item.type][language]}</span> : null}
        <Link href={href} className="block min-h-11 py-1 font-semibold leading-snug hover:text-primary sm:min-h-0" dir="auto">
          {main?.title || t("articles.untitled")}
        </Link>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {item.translations.map((tr) => (
          <Badge key={tr.language} variant="outline" className="ltr">
            {tr.language.toUpperCase()}
          </Badge>
        ))}
        {missing ? <Badge className="bg-warning-soft text-warning">{t("articles.missingOther", { language: main?.language === "ar" ? "EN" : "AR" })}</Badge> : null}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {item.archivedAt ? <ArticleStatusBadge status="archived" /> : item.translations.map((tr) => <ArticleStatusBadge key={tr.language} status={tr.status} />)}
      </div>
      <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground sm:justify-end">
        <span>{formatDate(main?.firstPublishedAt ?? main?.scheduledAt ?? item.updatedAt, language)}</span>
        <span title={t("articles.views7d")}>{item.views7d ?? "—"}</span>
        <Link href={href} aria-label={t("articles.actions.edit")} className="inline-flex size-11 items-center justify-center rounded-md hover:bg-muted sm:size-8">
          <PenLine className="size-4" aria-hidden />
        </Link>
      </div>
    </li>
  );
}
