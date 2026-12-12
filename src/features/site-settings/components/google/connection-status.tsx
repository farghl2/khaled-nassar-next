"use client";

import { CircleAlert, CircleCheck, CircleDashed } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GoogleConnectionDto } from "@/shared/contracts/google-connection.contract";
import { formatWhen } from "../../lib/history-values";

/** Connected, failing, untested or not connected, with the last test and last sync (F-J15). */
export function ConnectionStatus({ connection }: { connection: GoogleConnectionDto }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === "en" ? "en" : "ar";
  const Icon = connection.status === "connected" ? CircleCheck : connection.status === "failing" ? CircleAlert : CircleDashed;
  const tone = connection.status === "connected" ? "text-primary" : connection.status === "failing" ? "text-destructive" : "text-muted-foreground";
  return (
    <section aria-live="polite" className="flex flex-col gap-1 rounded-xl border border-border bg-card p-4">
      <p className={`flex items-center gap-2 font-semibold ${tone}`}>
        <Icon className="size-5" aria-hidden />
        {t(`settings.google.status.${connection.status}`)}
      </p>
      {connection.lastTest ? <p className="text-sm text-muted-foreground">{t("settings.google.lastTest", { when: formatWhen(connection.lastTest.testedAt, language) })}</p> : null}
      {connection.lastSyncAt ? <p className="text-sm text-muted-foreground">{t("settings.google.lastSync", { when: formatWhen(connection.lastSyncAt, language) })}</p> : null}
    </section>
  );
}
