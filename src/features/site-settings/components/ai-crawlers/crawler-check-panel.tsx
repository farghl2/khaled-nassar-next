"use client";

import { CircleAlert, CircleCheck, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { useAiCrawlerCheck, useRunAiCrawlerCheck } from "../../hooks/use-site-settings";
import { formatWhen } from "../../lib/history-values";

/**
 * "Check" (spec 08 §2.13): our server asks for the Arabic home as each allowed answer bot. The wording
 * is honest: a block is reliable, "allowed" is a good sign only. Each failure names what to change.
 */
export function CrawlerCheckPanel({ unsaved }: { unsaved: boolean }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === "en" ? "en" : "ar";
  const last = useAiCrawlerCheck();
  const run = useRunAiCrawlerCheck();
  const check = last.data;
  return (
    <div id="field-check" tabIndex={-1} className="flex flex-col gap-3 sm:col-span-2">
      <p className="text-sm text-muted-foreground">{t("settings.aiCrawlers.check.hint")}</p>
      <Button type="button" variant="outline" className="min-h-11 self-start" disabled={run.isPending} onClick={() => run.mutate()}>
        <Search className="size-4" aria-hidden />
        {run.isPending ? t("settings.aiCrawlers.check.running") : t("settings.aiCrawlers.check.run")}
      </Button>
      {unsaved ? <p className="text-sm text-muted-foreground">{t("settings.aiCrawlers.check.unsaved")}</p> : null}
      <div aria-live="polite">
        {check?.checkedAt ? (
          <div className="flex flex-col gap-2 text-sm">
            <p className="text-muted-foreground">{t("settings.aiCrawlers.check.checkedAt", { when: formatWhen(check.checkedAt, language) })}</p>
            {check.results.length === 0 ? <p>{t("settings.aiCrawlers.check.none")}</p> : null}
            <ul className="flex flex-col gap-2">
              {check.results.map((row) => {
                const ok = row.result === "allowed";
                return (
                  <li key={row.userAgent} className="flex flex-col gap-0.5">
                    <span className="flex items-center gap-2">
                      {ok ? <CircleCheck className="size-4 text-primary" aria-hidden /> : <CircleAlert className="size-4 text-destructive" aria-hidden />}
                      <span dir="ltr" className="font-mono font-semibold">
                        {row.userAgent}
                      </span>
                      <span className={ok ? undefined : "text-destructive"}>{t(`settings.aiCrawlers.check.results.${row.result}`)}</span>
                    </span>
                    {row.result === "allowed" ? null : <span className="ps-6 text-muted-foreground">{t(`settings.aiCrawlers.check.fix.${row.result}`)}</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("settings.aiCrawlers.check.never")}</p>
        )}
      </div>
    </div>
  );
}
