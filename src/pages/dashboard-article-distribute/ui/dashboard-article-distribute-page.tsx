"use client";

import { use } from "react";
import { notFound } from "next/navigation";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/shared/components/common/page-header";
import { DistributionView } from "@/features/article-editor";

export function DashboardArticleDistributePage({ params }: { params: Promise<{ id: string; language: string }> }) {
  const { id, language } = use(params);
  const { t } = useTranslation();
  if (language !== "ar" && language !== "en") notFound();
  return (
    <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("distribution.title")} back={{ href: `/dashboard/articles/${id}/${language}`, label: t("versions.backToEditor") }} />
      <DistributionView id={id} language={language} />
    </div>
  );
}
