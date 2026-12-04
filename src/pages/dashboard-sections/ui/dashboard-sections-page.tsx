"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { SectionsList } from "@/features/sections";
import { Button } from "@/shared/components/ui/button";
import { PageHeader } from "@/shared/components/common/page-header";

export function DashboardSectionsPage() {
  const { t } = useTranslation();
  return (
    <Can permission="taxonomy" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader
          title={t("taxonomy.sections.title")}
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
