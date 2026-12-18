"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Radio } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard, TextField } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import { apiErrorOf } from "@/shared/lib/api-error";
import { isSlug } from "@/shared/vocabulary/slug";
import { useStartLive } from "../hooks/use-live";
import { LIVE_LIMITS } from "../lib/live-time";
import type { LiveLanguage, LivePrefill } from "../types/live-editor.types";
import { BannerPointing, type BannerChoice } from "./banner-pointing";
import { ChoiceChips } from "./choice-chips";

type Values = { language: LiveLanguage; title: string; slug: string; pinnedSummary: string };

/**
 * "Start live coverage" (F-J10, spec 06 §8.2): public as soon as it starts. `?fromArticle=` fills it from the
 * article; a taken address offers the next free one.
 */
export function LiveStartForm({ prefill, canUseBanner }: { prefill: LivePrefill | null; canUseBanner: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const start = useStartLive();
  const [values, setValues] = useState<Values>({ language: prefill?.language ?? "ar", title: prefill?.title ?? "", slug: prefill?.slug ?? "", pinnedSummary: prefill?.pinnedSummary ?? "" });
  const [articleId, setArticleId] = useState(prefill?.articleId ?? null);
  const [banner, setBanner] = useState<BannerChoice>({ point: false, hours: 6 });
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const set = (patch: Partial<Values>) => setValues((current) => ({ ...current, ...patch }));

  const title = values.title.trim();
  const summary = values.pinnedSummary.trim();
  const errors = {
    title: title.length < 5 ? t("liveEditor.start.titleTooShort") : undefined,
    slug: !isSlug(values.slug) ? t("liveEditor.start.slugInvalid") : suggestion ? t("liveEditor.start.slugTaken", { suggestion }) : undefined,
    pinnedSummary: summary.length < 10 ? t("liveEditor.start.summaryTooShort") : undefined,
  };
  const valid = !errors.title && !errors.slug && !errors.pinnedSummary;

  const submit = () => {
    setChecked(true);
    if (!valid) return;
    const body = { language: values.language, title, slug: values.slug, pinnedSummary: summary, ...(articleId ? { articleId } : {}), ...(banner.point ? { pointBanner: true, bannerDurationHours: banner.hours } : {}) };
    start.mutate(body, {
      onSuccess: (coverage) => router.push(`/dashboard/live/${coverage.id}`),
      onError: (error) => {
        const { code, meta } = apiErrorOf(error);
        if (code === "LIVE_SLUG_TAKEN" && typeof meta?.suggestion === "string") setSuggestion(meta.suggestion);
      },
    });
  };

  return (
    <FormCard title={t("liveEditor.start.title")} icon={<Radio className="size-4 text-destructive" aria-hidden />}>
      <div className="sm:col-span-2">
        <ChoiceChips id="live-language" label={t("liveEditor.start.language")} options={(["ar", "en"] as const).map((value) => ({ value, label: t(`liveEditor.languages.${value}`) }))} value={values.language} onChange={(language) => (set({ language }), setArticleId(null))} />
      </div>
      <div className="sm:col-span-2">
        <TextField id="live-title" label={t("liveEditor.start.titleLabel")} value={values.title} onChange={(value) => set({ title: value.slice(0, LIVE_LIMITS.title) })} error={checked ? errors.title : undefined} hint={`${values.title.length}/${LIVE_LIMITS.title}`} />
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <TextField id="live-slug" ltr label={t("liveEditor.start.slugLabel")} value={values.slug} onChange={(value) => (set({ slug: value.toLowerCase() }), setSuggestion(null))} error={checked || suggestion ? errors.slug : undefined} hint={t("liveEditor.start.slugHint", { language: values.language })} />
        {suggestion ? (
          <Button type="button" variant="outline" className="min-h-11 self-start" onClick={() => (set({ slug: suggestion }), setSuggestion(null))}>
            {t("liveEditor.start.useSuggestion", { suggestion })}
          </Button>
        ) : null}
      </div>
      <div className="sm:col-span-2">
        <TextField id="live-summary" multiline label={t("liveEditor.start.summaryLabel")} value={values.pinnedSummary} onChange={(value) => set({ pinnedSummary: value.slice(0, LIVE_LIMITS.pinnedSummary) })} error={checked ? errors.pinnedSummary : undefined} hint={`${values.pinnedSummary.length}/${LIVE_LIMITS.pinnedSummary}`} />
      </div>
      {articleId && prefill ? (
        <p className="flex flex-wrap items-center gap-2 rounded-md bg-muted p-3 text-sm sm:col-span-2">
          {t("liveEditor.start.fromArticle", { title: prefill.articleTitle })}
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setArticleId(null)}>
            {t("liveEditor.start.unlinkArticle")}
          </Button>
        </p>
      ) : null}
      {canUseBanner ? (
        <div className="sm:col-span-2">
          <BannerPointing value={banner} onChange={setBanner} />
        </div>
      ) : null}
      <div className="sticky bottom-0 -mx-6 flex border-t border-border bg-card px-6 py-3 sm:static sm:col-span-2 sm:mx-0 sm:border-0 sm:p-0">
        <Button type="button" variant="destructive" className="min-h-11 w-full sm:w-auto" disabled={start.isPending} onClick={submit}>
          <Radio className="size-4" aria-hidden />
          {start.isPending ? t("liveEditor.start.starting") : t("liveEditor.start.submit")}
        </Button>
      </div>
    </FormCard>
  );
}
