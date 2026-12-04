"use client";

import { use } from "react";
import { Shield } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { RoleEditor } from "@/features/roles";
import { PageHeader } from "@/shared/components/common/page-header";

export function DashboardRoleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useTranslation();

  return (
    <Can permission="people" fallback={<NoAccessScreen />}>
      <PageHeader icon={Shield} title={t("roles.title")} back={{ href: "/dashboard/roles", label: t("roles.backToRoles") }} />
      <RoleEditor roleId={id} />
    </Can>
  );
}
