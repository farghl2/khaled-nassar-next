"use client";

import { use } from "react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { StaffDetailView } from "@/features/staff-accounts";
import { PageHeader } from "@/shared/components/common/page-header";

export function TeamDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();

  return (
    <Can permission="people" fallback={<NoAccessScreen />}>
      <PageHeader
        title={t("team.detail.editTitle")}
        back={{ href: "/dashboard/team", label: t("team.backToTeam") }}
      />
      <StaffDetailView staffId={id} actorIsOwner={actor?.isOwner ?? false} />
    </Can>
  );
}
