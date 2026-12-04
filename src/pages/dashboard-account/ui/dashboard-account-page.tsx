"use client";

import { UserCog } from "lucide-react";
import { useTranslation } from "react-i18next";
import { MyAccountView } from "@/features/my-account";
import { PageHeader } from "@/shared/components/common/page-header";

export function DashboardAccountPage() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeader icon={UserCog} title={t("account.title")} description={t("account.subtitle")} />
      <MyAccountView />
    </>
  );
}
