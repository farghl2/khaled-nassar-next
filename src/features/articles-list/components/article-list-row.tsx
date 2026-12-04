"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { ARTICLE_TYPE_LABELS } from "@/shared/vocabulary/article-types";
import type { ArticleListItem } from "../types/articles-list.types";
import { ArticleStatusBadge } from "./article-status-badge";

function formatDate(value: string | null, language: string): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat(language === "ar" ? "ar-KW-u-nu-latn" : "en-US", { dateStyle: "medium", timeZone: "Asia/Kuwait" }).format(new Date(value));
}

/** Cells stack into a card on phones and sit in columns from md up (see ArticlesTable). */
const cell = "block px-3 md:table-cell md:border-b md:border-border md:py-2.5 md:align-middle";

/** One article as a table row: headline (the link to the editor), languages, status, date, views, Edit. */
export function ArticleListRow({ item }: { item: ArticleListItem }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === "en" ? "en" : "ar";
  const main = item.translations.find((tr) => tr.language === language) ?? item.translations[0];
  const missing = item.translations.length < 2;
  const href = `/dashboard/articles/${item.id}/${main?.language ?? "ar"}`;
  return (
    <tr className="grid grid-cols-[1fr_auto] gap-y-2 border-b border-border py-3 last:border-b-0 md:table-row md:py-0 md:hover:bg-muted/50 md:[&:last-child>td]:border-b-0">
      <td className={`${cell} col-span-2 min-w-0 md:min-w-60`}>
        {item.type ? <span className="text-xs font-semibold text-accent-strong">{ARTICLE_TYPE_LABELS[item.type][language]}</span> : null}
        <Link href={href} className="block min-h-11 py-1 font-semibold leading-snug hover:text-primary md:min-h-0" dir="auto">
          {main?.title || t("articles.untitled")}
        </Link>
      </td>
      <td className={`${cell} whitespace-nowrap`}>
        <span className="flex flex-wrap items-center gap-1.5 text-xs">
          {item.translations.map((tr) => (
            <Badge key={tr.language} variant="outline" className="ltr">
              {tr.language.toUpperCase()}
            </Badge>
          ))}
          {missing ? <Badge className="bg-warning-soft text-warning">{t("articles.missingOther", { language: main?.language === "ar" ? "EN" : "AR" })}</Badge> : null}
        </span>
      </td>
      <td className={`${cell} whitespace-nowrap`}>
        <span className="flex flex-wrap gap-1.5">
          {item.archivedAt ? <ArticleStatusBadge status="archived" /> : item.translations.map((tr) => <ArticleStatusBadge key={tr.language} status={tr.status} />)}
        </span>
      </td>
      <td className={`${cell} text-sm whitespace-nowrap text-muted-foreground tabular-nums`}>{formatDate(main?.firstPublishedAt ?? main?.scheduledAt ?? item.updatedAt, language)}</td>
      <td className={`${cell} text-sm whitespace-nowrap text-muted-foreground tabular-nums`}>
        <span className="md:hidden">{t("articles.columns.views")}: </span>
        {item.views7d ?? "—"}
      </td>
      <td className={`${cell} col-span-2 md:text-end`}>
        <Button asChild variant="outline" size="sm" className="min-h-11 w-full md:min-h-9 md:w-auto">
          <Link href={href}>{t("articles.actions.edit")}</Link>
        </Button>
      </td>
    </tr>
  );
}
