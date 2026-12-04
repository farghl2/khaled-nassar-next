"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PenLine } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { ARTICLE_TYPES, ARTICLE_TYPE_LABELS, type ArticleType } from "@/shared/vocabulary/article-types";
import { useCreateArticle } from "../hooks/use-articles-list";
import type { ArticleLanguage } from "../types/articles-list.types";

/** F-J02 step 1: choose the language (required) and, if known, the type; then the editor opens. */
export function NewArticleForm({ canBreaking }: { canBreaking: boolean }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const create = useCreateArticle();
  const [language, setLanguage] = useState<ArticleLanguage>("ar");
  const [type, setType] = useState<ArticleType | undefined>();
  const ui = i18n.language === "en" ? "en" : "ar";
  const types = ARTICLE_TYPES.filter((item) => item !== "breaking" || canBreaking);

  const start = () =>
    create.mutate({ language, type }, { onSuccess: (view) => router.push(`/dashboard/articles/${view.id}/${language}`) });

  return (
    <form className="flex flex-col gap-6 rounded-lg border border-border bg-card p-5" onSubmit={(event) => (event.preventDefault(), start())}>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">{t("articles.fields.language")} <span className="text-destructive">*</span></legend>
        <div className="flex flex-wrap gap-2">
          {(["ar", "en"] as const).map((item) => (
            <Button key={item} type="button" className="min-h-11" variant={language === item ? "default" : "outline"} aria-pressed={language === item} onClick={() => setLanguage(item)}>
              {item === "ar" ? "عربي" : "English"}
            </Button>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">
          {t("articles.fields.type")} <span className="font-normal text-muted-foreground">{t("articles.optional")}</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {types.map((item) => (
            <Button key={item} type="button" className="min-h-11" variant={type === item ? "default" : "outline"} aria-pressed={type === item} onClick={() => setType(type === item ? undefined : item)}>
              {ARTICLE_TYPE_LABELS[item][ui]}
            </Button>
          ))}
        </div>
      </fieldset>
      <div data-action-bar className="sticky bottom-(--dashboard-bottom-bar) -mx-5 -mb-5 border-t border-border bg-card p-4 sm:static sm:m-0 sm:border-0 sm:p-0">
        <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={create.isPending}>
          <PenLine className="size-4" aria-hidden />
          {create.isPending ? t("articles.actions.starting") : t("articles.actions.startWriting")}
        </Button>
      </div>
    </form>
  );
}
