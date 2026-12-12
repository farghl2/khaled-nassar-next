"use client";

import { Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { publicEnv } from "@/shared/config/env";
import { useSitemapStatus, useSubmitSitemaps } from "../../hooks/use-site-settings";
import { formatWhen } from "../../lib/history-values";

const SITEMAPS = ["/sitemap.xml", "/ar/news-sitemap.xml", "/en/news-sitemap.xml"];

/** The sitemaps, "Submit again" and the last result per target (spec 08 §2.11, §8.1). */
export function SitemapsPanel() {
  const { t, i18n } = useTranslation();
  const language = i18n.language === "en" ? "en" : "ar";
  const status = useSitemapStatus();
  const submit = useSubmitSitemaps();
  const last = status.data;
  return (
    <div className="flex flex-col gap-3 sm:col-span-2" id="field-sitemaps" tabIndex={-1}>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm" dir="ltr">
        {SITEMAPS.map((path) => (
          <li key={path}>
            <a href={new URL(path, publicEnv.NEXT_PUBLIC_SITE_URL).toString()} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-mono text-primary underline-offset-4 hover:underline">
              {path}
            </a>
          </li>
        ))}
      </ul>
      <Button type="button" variant="outline" className="min-h-11 self-start" disabled={submit.isPending} onClick={() => submit.mutate()}>
        <Send className="size-4" aria-hidden />
        {t("settings.seo.sitemaps.submit")}
      </Button>
      <div aria-live="polite" className="text-sm text-muted-foreground">
        {last?.submittedAt ? (
          <>
            <p>{t("settings.seo.sitemaps.lastSubmitted", { when: formatWhen(last.submittedAt, language) })}</p>
            <ul className="mt-1 flex flex-col gap-1">
              {last.results.map((result, index) => (
                <li key={`${result.target}-${index}`} className={result.code === "failed" || result.code === "no_permission" ? "text-destructive" : undefined}>
                  <span dir="ltr" className="font-mono">
                    {result.target === "indexnow" ? "IndexNow" : new URL(result.target).pathname}
                  </span>
                  {": "}
                  {t(`settings.seo.sitemaps.codes.${result.code}`)}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>{t("settings.seo.sitemaps.never")}</p>
        )}
      </div>
    </div>
  );
}
