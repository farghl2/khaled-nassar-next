"use client";

import Link from "next/link";
import { Plus, Shield } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { RolesList } from "@/features/roles";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";

export function DashboardRolesPage() {
  const { t } = useTranslation();

  return (
    <Can permission="people" fallback={<NoAccessScreen />}>
      <PageHeader
        icon={Shield}
        title={t("roles.title")}
        description={t("roles.subtitle")}
        actions={
          <Button asChild>
            <Link href="/dashboard/roles/new">
              <Plus className="size-4" aria-hidden />
              {t("roles.newRole")}
            </Link>
          </Button>
        }
      />
      <RolesList />
    </Can>
  );
}
