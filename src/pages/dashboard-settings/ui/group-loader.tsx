"use client";

import type { ReactNode } from "react";
import { RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";

/** Loading and failed states shared by the settings screens (spec 08 §8.2). */
export function SettingsScreenState({ title, state, onRetry }: { title: string; state: "loading" | "error"; onRetry: () => void }): ReactNode {
  const { t } = useTranslation();
  if (state === "loading")
    return (
      <div className="flex w-full flex-col gap-4" aria-busy="true">
        <PageHeader title={title} />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
      <PageHeader title={title} />
      <p>{t("settings.errors.generic")}</p>
      <Button variant="outline" className="min-h-11" onClick={onRetry}>
        <RotateCw className="size-4" aria-hidden />
        {t("settings.retry")}
      </Button>
    </div>
  );
}
