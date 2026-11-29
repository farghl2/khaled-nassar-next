"use client";

import Link from "next/link";
import { LayoutDashboard, LogOut, UserCog, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, useCurrentActor, useSignOut } from "@/features/current-actor";
import { SystemHealthCard } from "@/features/system-health";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";

/** Dashboard start page, protected behind a full signed-in session. */
export function DashboardHomePage() {
  const { t, i18n } = useTranslation();
  const { data: actor, isPending } = useCurrentActor();
  const signOut = useSignOut();

  const roleName = actor ? (i18n.language === "en" ? actor.role.nameEn : actor.role.nameAr) : "";

  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <LayoutDashboard className="size-7 text-primary" aria-hidden />
          <h1 className="font-display text-3xl font-bold">{t("dashboard.title")}</h1>
          {roleName ? <Badge variant="secondary">{roleName}</Badge> : null}
        </div>
        <div className="flex items-center gap-2">
          <Can permission="people">
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/team">
                <Users className="size-4" aria-hidden />
                {t("dashboard.team")}
              </Link>
            </Button>
          </Can>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/account">
              <UserCog className="size-4" aria-hidden />
              {t("dashboard.myAccount")}
            </Link>
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
            <LogOut className="size-4" aria-hidden />
            {t("dashboard.signOut")}
          </Button>
        </div>
      </header>

      {isPending ? (
        <Skeleton className="h-6 w-64" />
      ) : (
        <p className="text-muted-foreground">{t("dashboard.welcome", { name: actor?.name ?? "" })}</p>
      )}

      <SystemHealthCard />
    </main>
  );
}
