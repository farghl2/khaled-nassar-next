"use client";

import { useTranslation } from "react-i18next";
import { publicEnv } from "@/shared/config/env";
import { applyTitleTemplate } from "@/shared/vocabulary/seo";

const host = () => new URL(publicEnv.NEXT_PUBLIC_SITE_URL).host;

/** Search results cut titles around 60 characters and descriptions around 155. */
const cut = (text: string, length: number) => (text.length > length ? `${text.slice(0, length - 1)}…` : text);

/** How an article looks in Google with this template (spec 08 §8.1). */
export function SearchPreview({ template, description, language }: { template: string; description: string; language: "ar" | "en" }) {
  const { t } = useTranslation();
  const title = applyTitleTemplate(template, t("settings.seo.sampleHeadline"));
  return (
    <figure className="flex flex-col gap-1 rounded-lg border border-border bg-card p-4 sm:col-span-2" aria-label={t("settings.seo.searchPreview")} data-testid="search-preview">
      <span className="text-xs text-muted-foreground" dir="ltr">
        {host()} › {language} › articles › …
      </span>
      <span className="text-lg font-medium text-primary" dir={language === "ar" ? "rtl" : "ltr"}>
        {cut(title, 60)}
      </span>
      <span className="text-sm text-muted-foreground" dir={language === "ar" ? "rtl" : "ltr"}>
        {cut(description, 155)}
      </span>
    </figure>
  );
}

/** The WhatsApp / X card a shared home link shows (default share image, 1200 × 630). */
export function SharePreview({ imageUrl, title, description, language }: { imageUrl: string | null; title: string; description: string; language: "ar" | "en" }) {
  const { t } = useTranslation();
  return (
    <figure className="flex max-w-sm flex-col overflow-hidden rounded-lg border border-border bg-card sm:col-span-2" aria-label={t("settings.seo.sharePreview")} dir={language === "ar" ? "rtl" : "ltr"}>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- a preview of a media library image at its own URL
        <img src={imageUrl} alt="" className="aspect-[1200/630] w-full object-cover" />
      ) : (
        <div className="grid aspect-[1200/630] w-full place-items-center bg-muted text-sm text-muted-foreground">{t("settings.seo.noShareImage")}</div>
      )}
      <figcaption className="flex flex-col gap-1 p-3">
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-muted-foreground">{cut(description, 90)}</span>
        <span className="text-xs text-muted-foreground" dir="ltr">
          {host()}
        </span>
      </figcaption>
    </figure>
  );
}
