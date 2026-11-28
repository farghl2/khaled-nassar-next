"use client";

import { LayoutDashboard } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SystemHealthCard } from "@/features/system-health";

/** Dashboard start page. Grows as modules are built. */
export function DashboardHomePage() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col gap-6 px-4 py-10">
      <h1 className="flex items-center gap-3 font-display text-3xl font-bold">
        <LayoutDashboard className="size-7 text-primary" aria-hidden />
        {t("dashboard.title")}
      </h1>
      <p className="text-muted-foreground">{t("dashboard.welcome")}</p>
      <SystemHealthCard />
    </main>
  );
}
