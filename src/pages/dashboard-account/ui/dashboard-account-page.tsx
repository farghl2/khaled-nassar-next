"use client";

import { useTranslation } from "react-i18next";
import { MyAccountView } from "@/features/my-account";
import { PageHeader } from "@/shared/components/common/page-header";

export function DashboardAccountPage() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeader title={t("account.title")} />
      <MyAccountView />
    </>
  );
}
