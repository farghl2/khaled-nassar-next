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
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <SectionsPageHeader
          title={t("taxonomy.sections.title")}
          subtitle={t("taxonomy.sections.subtitle")}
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
      </div>
    </Can>
  );
}
