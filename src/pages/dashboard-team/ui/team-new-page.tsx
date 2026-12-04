"use client";

import { UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { CreateStaffForm } from "@/features/staff-accounts";
import { PageHeader } from "@/shared/components/common/page-header";

export function TeamNewPage() {
  const { t } = useTranslation();

  return (
    <Can permission="people" fallback={<NoAccessScreen />}>
      <PageHeader
        icon={UserPlus}
        title={t("team.create.title")}
        description={t("team.create.subtitle")}
        back={{ href: "/dashboard/team", label: t("team.backToTeam") }}
      />
      <CreateStaffForm />
    </Can>
  );
}
