"use client";

import { ShieldPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { RoleNewForm } from "@/features/roles";
import { PageHeader } from "@/shared/components/common/page-header";

export function DashboardRoleNewPage() {
  const { t } = useTranslation();

  return (
    <Can permission="people" fallback={<NoAccessScreen />}>
      <PageHeader icon={ShieldPlus} title={t("roles.newRole")} back={{ href: "/dashboard/roles", label: t("roles.backToRoles") }} />
      <RoleNewForm />
    </Can>
  );
}
