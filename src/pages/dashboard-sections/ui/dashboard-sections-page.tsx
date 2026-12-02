"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { SectionsList } from "@/features/sections";
import { Button } from "@/shared/components/ui/button";
import { SectionsPageHeader } from "./sections-page-header";

export function DashboardSectionsPage() {
  const { t } = useTranslation();
  return (
    <Can permission="taxonomy" fallback={<NoAccessScreen />}>
      <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-4 py-10">
        <SectionsPageHeader
          title={t("taxonomy.sections.title")}
          subtitle={t("taxonomy.sections.subtitle")}
          back={{ href: "/dashboard", label: t("dashboard.backToDashboard") }}
          actions={
            <Button asChild className="min-h-11 sm:min-h-8">
              <Link href="/dashboard/sections/new">
                <Plus className="size-4" aria-hidden />
                {t("taxonomy.sections.new")}
              </Link>
            </Button>
          }
        />
        <SectionsList />
      </main>
    </Can>
  );
}
