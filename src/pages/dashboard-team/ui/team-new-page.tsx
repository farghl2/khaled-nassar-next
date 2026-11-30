"use client";

import Link from "next/link";
import { ArrowRight, UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { CreateStaffForm } from "@/features/staff-accounts";
import { Button } from "@/shared/components/ui/button";

export function TeamNewPage() {
  const { t } = useTranslation();

  return (
    <Can permission="people" fallback={<NoAccessScreen />}>
      <main className="mx-auto flex min-h-dvh max-w-4xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="flex items-center gap-2.5 font-display text-2xl font-bold sm:text-3xl">
            <UserPlus className="size-7 text-primary" aria-hidden />
            {t("team.create.title")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("team.create.subtitle")}</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/dashboard/team">
            <ArrowRight className="size-4 rtl:rotate-0 ltr:rotate-180" aria-hidden />
            {t("team.backToTeam")}
          </Link>
        </Button>
      </header>
      <CreateStaffForm />
      </main>
    </Can>
  );
}
