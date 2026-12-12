"use client";

import { CircleAlert, CircleCheck, PlugZap } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import type { GoogleConnectionDto, GoogleTestResultDto } from "@/shared/contracts/google-connection.contract";
import { useTestGoogleConnection } from "../../hooks/use-site-settings";

type Code = GoogleTestResultDto["ga4"];

/** "Test connection" (F-J15): one line per check with what to do when it fails, and the missing GA4 dimensions. */
export function GoogleTestCard({ connection, unsaved }: { connection: GoogleConnectionDto; unsaved: boolean }) {
  const { t } = useTranslation();
  const test = useTestGoogleConnection();
  const result = test.data ?? connection.lastTest;
  return (
    <FormCard title={t("settings.google.cards.test")} icon={<PlugZap className="size-4 text-primary" aria-hidden />}>
      <div id="field-test" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-3 rounded-lg outline-none sm:col-span-2">
        <Button type="button" className="min-h-11 self-start" disabled={test.isPending || unsaved} onClick={() => test.mutate(undefined)}>
          <PlugZap className="size-4" aria-hidden />
          {test.isPending ? t("settings.google.test.running") : t("settings.google.test.run")}
        </Button>
        {unsaved ? <p className="text-sm text-muted-foreground">{t("settings.google.test.saveFirst")}</p> : null}
        <div aria-live="polite">
          {result ? (
            <ul className="flex flex-col gap-2 text-sm">
              <CheckLine name={t("settings.google.test.ga4")} code={result.ga4} where="ga4" />
              <CheckLine name={t("settings.google.test.searchConsole")} code={result.searchConsole.code} where="searchConsole" />
              {result.searchConsole.code === "ok" && !result.searchConsole.canSubmitSitemaps ? <li className="ps-6 text-muted-foreground">{t("settings.google.test.needsFull")}</li> : null}
              <CheckLine name={t("settings.google.test.dimensions")} code={result.customDimensions.code} where="ga4" />
              {result.customDimensions.code === "ok" && result.customDimensions.missing.length > 0 ? (
                <li className="flex flex-col gap-1 ps-6">
                  <span>{t("settings.google.test.missingDimensions")}</span>
                  <span dir="ltr" className="font-mono text-muted-foreground">
                    {result.customDimensions.missing.join(", ")}
                  </span>
                </li>
              ) : null}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t("settings.google.test.never")}</p>
          )}
        </div>
      </div>
    </FormCard>
  );
}

function CheckLine({ name, code, where }: { name: string; code: Code; where: "ga4" | "searchConsole" }) {
  const { t } = useTranslation();
  const ok = code === "ok";
  return (
    <li className="flex flex-col gap-0.5">
      <span className="flex items-center gap-2">
        {ok ? <CircleCheck className="size-4 text-primary" aria-hidden /> : <CircleAlert className="size-4 text-destructive" aria-hidden />}
        <span className="font-semibold">{name}</span>
        <span className={ok ? undefined : "text-destructive"}>{t(`settings.google.codes.${code}`)}</span>
      </span>
      {code === "ok" ? null : <span className="ps-6 text-muted-foreground">{t(`settings.google.fix.${where}.${code}`)}</span>}
    </li>
  );
}
