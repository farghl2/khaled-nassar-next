"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Copy, KeyRound, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { FormCard } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import type { GoogleConnectionDto } from "@/shared/contracts/google-connection.contract";
import { apiErrorOf } from "@/shared/lib/api-error";
import { GOOGLE_KEY_MAX_LENGTH } from "@/shared/vocabulary/google-connection";
import { useSaveGoogleKey } from "../../hooks/use-site-settings";
import { formatWhen } from "../../lib/history-values";

/**
 * Step 4 (F-J15): the service account key. The file is read in the browser and sent as text, never kept
 * there. The email to add in Google is shown with "Copy"; a replacement must pass the test (§2.14).
 */
export function GoogleKeyCard({ connection }: { connection: GoogleConnectionDto }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === "en" ? "en" : "ar";
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const save = useSaveGoogleKey((error) => {
    const code = apiErrorOf(error).code;
    if (code === "GOOGLE_KEY_INVALID" || code === "GOOGLE_KEY_REJECTED") {
      setProblem(t(`settings.errors.${code}`));
      return true;
    }
    return false;
  });

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setProblem(null);
    if (!file) return;
    if (file.size > GOOGLE_KEY_MAX_LENGTH) {
      setProblem(t("settings.errors.GOOGLE_KEY_INVALID"));
      return;
    }
    save.mutate(await file.text());
  };

  const copy = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      toast.success(t("settings.google.key.copied"));
    } catch {
      toast.error(t("settings.google.key.copyFailed"));
    }
  };

  return (
    <FormCard title={t("settings.google.cards.key")} icon={<KeyRound className="size-4 text-primary" aria-hidden />}>
      <div id="field-key" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-3 rounded-lg outline-none sm:col-span-2">
        <p className="text-sm font-medium">{t("settings.google.step", { step: 4 })} · {t("settings.google.key.title")}</p>
        <ol className="list-decimal space-y-1 ps-5 text-sm text-muted-foreground">
          <li>{t("settings.google.key.instructions.create")}</li>
          <li>{t("settings.google.key.instructions.download")}</li>
          <li>{t("settings.google.key.instructions.upload")}</li>
          <li>{t("settings.google.key.instructions.grant")}</li>
        </ol>
        {connection.key ? (
          <div className="flex flex-col gap-2 rounded-lg bg-muted p-3">
            <span className="text-sm">{t("settings.google.key.email")}</span>
            <div className="flex flex-wrap items-center gap-2">
              <code dir="ltr" className="break-all text-sm font-semibold">
                {connection.key.clientEmail}
              </code>
              <Button type="button" variant="outline" className="min-h-11" onClick={() => void copy(connection.key!.clientEmail)}>
                <Copy className="size-4" aria-hidden />
                {t("settings.google.key.copy")}
              </Button>
            </div>
            <span className="text-xs text-muted-foreground">
              {t("settings.google.key.facts", { project: connection.key.projectId, fingerprint: connection.key.fingerprint, when: formatWhen(connection.key.addedAt, language) })}
            </span>
          </div>
        ) : null}
        <input ref={input} id="google-key-file" type="file" accept="application/json,.json" className="sr-only" onChange={(event) => void choose(event)} />
        <Button type="button" variant="outline" className="min-h-11 self-start" disabled={save.isPending} onClick={() => input.current?.click()}>
          <Upload className="size-4" aria-hidden />
          {connection.key ? t("settings.google.key.replace") : t("settings.google.key.upload")}
        </Button>
        {connection.key ? <p className="text-sm text-muted-foreground">{t("settings.google.key.replaceHint")}</p> : null}
        {problem ? (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        ) : null}
      </div>
    </FormCard>
  );
}
