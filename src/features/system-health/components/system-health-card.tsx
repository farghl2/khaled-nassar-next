"use client";

import { Activity, Database } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/utils/cn";
import { useSystemHealth } from "../hooks/use-system-health";

/** Shows whether the platform and its database are up. */
export function SystemHealthCard() {
  const { t } = useTranslation();
  const { data, isPending } = useSystemHealth();

  if (isPending) return <Skeleton className="h-28 w-full max-w-md" />;

  const ok = data?.status === "ok";
  const databaseUp = data?.checks.database === "up";

  return (
    <section className="w-full max-w-md rounded-2xl border border-border bg-card p-5" aria-labelledby="system-health-title">
      <h2 id="system-health-title" className="flex items-center gap-2 font-display text-lg font-bold">
        <Activity className="size-5 text-primary" aria-hidden />
        {t("health.title")}
      </h2>
      <p className={cn("mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold", ok ? "bg-success-soft text-success" : "bg-warning-soft text-warning")}>
        <span className={cn("size-2 rounded-full", ok ? "bg-success" : "bg-warning")} aria-hidden />
        {ok ? t("health.ok") : t("health.degraded")}
      </p>
      <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
        <Database className="size-4" aria-hidden />
        {t("health.database")}: {databaseUp ? t("health.up") : t("health.down")}
      </p>
    </section>
  );
}
