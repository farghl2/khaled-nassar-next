"use client";

import Link from "next/link";
import { UserPlus, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { StaffListView } from "@/features/staff-accounts";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";

export function TeamListPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();

  return (
    <Can permission="people" fallback={<NoAccessScreen />}>
      <PageHeader
        icon={Users}
        title={t("team.title")}
        description={t("team.subtitle")}
        actions={
          actor?.isOwner ? (
            <Button asChild>
              <Link href="/dashboard/team/new">
                <UserPlus className="size-4" aria-hidden />
                {t("team.addMember")}
              </Link>
            </Button>
          ) : null
        }
      />
      <StaffListView isOwner={actor?.isOwner ?? false} />
    </Can>
  );
}
