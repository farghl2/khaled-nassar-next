"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { Siren } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import type { BreakingArticleOptionDto, BreakingDurationHours } from "@/shared/contracts/breaking.contract";
import { apiErrorOf } from "@/shared/lib/api-error";
import { useCurrentBreaking, useShowBreaking } from "../hooks/use-breaking";
import { BreakingArticleSearch } from "./breaking-article-search";
import { DurationChips } from "./duration-chips";

const LANGUAGES = ["ar", "en"] as const;

/**
 * "Show banner" (spec 06 §8.2): a language, a published breaking article, how long. When a banner is on, the
 * page warns first and only replaces after "Replace" (the one place that asks, §2.5).
 */
export function ShowBreakingForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const [language, setLanguage] = useQueryState("language", parseAsStringLiteral(LANGUAGES).withDefault("ar"));
  const [article, setArticle] = useState<BreakingArticleOptionDto | null>(null);
  const [hours, setHours] = useState<BreakingDurationHours>(6);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const { data: current } = useCurrentBreaking(language);
  const show = useShowBreaking();
  const active = current?.isActive ? current : null;

  const submit = (replaceCurrent: boolean) => {
    if (!article) return;
    show.mutate(
      { language, articleId: article.articleId, durationHours: hours, ...(replaceCurrent ? { replaceCurrent: true } : {}) },
      {
        onSuccess: () => router.push("/dashboard/breaking"),
        onError: (error) => {
          if (apiErrorOf(error).code === "BREAKING_ACTIVE") setConfirmReplace(true);
        },
      },
    );
  };

  return (
    <FormCard title={t("breaking.form.title")} icon={<Siren className="size-4 text-destructive" aria-hidden />}>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <span id="breaking-language-label" className="text-sm font-medium">
          {t("breaking.form.language")}
        </span>
        <div role="group" aria-labelledby="breaking-language-label" className="flex gap-2">
          {LANGUAGES.map((value) => (
            <Button
              key={value}
              type="button"
              variant={language === value ? "default" : "outline"}
              aria-pressed={language === value}
              className="min-h-11"
              onClick={() => (setArticle(null), setConfirmReplace(false), void setLanguage(value))}
            >
              {t(`breaking.languages.${value}`)}
            </Button>
          ))}
        </div>
      </div>
      <div className="sm:col-span-2">
        <BreakingArticleSearch key={language} language={language} selected={article} onSelect={setArticle} />
      </div>
      <div className="sm:col-span-2">
        <DurationChips id="breaking-new-duration" label={t("breaking.form.duration")} value={hours} onChange={setHours} />
      </div>
      {active ? (
        <p role="status" className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning sm:col-span-2">
          {t("breaking.form.replaceWarning", { headline: active.headline ?? t("breaking.screen.noHeadline") })}
        </p>
      ) : null}
      {confirmReplace || active ? (
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="button" variant="destructive" className="min-h-11" disabled={!article || show.isPending} onClick={() => submit(true)}>
            {t("breaking.form.replace")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center">
          <Button type="button" variant="destructive" className="min-h-11" disabled={!article || show.isPending} onClick={() => submit(false)}>
            <Siren className="size-4" aria-hidden />
            {show.isPending ? t("breaking.form.showing") : t("breaking.form.show")}
          </Button>
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {article ? t("breaking.form.chosen", { title: article.title }) : t("breaking.form.chooseFirst")}
          </span>
        </div>
      )}
    </FormCard>
  );
}
