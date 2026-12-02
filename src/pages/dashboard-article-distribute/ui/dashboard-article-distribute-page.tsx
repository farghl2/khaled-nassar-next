"use client";

import { use } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Share2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DistributionView } from "@/features/article-editor";

export function DashboardArticleDistributePage({ params }: { params: Promise<{ id: string; language: string }> }) {
  const { id, language } = use(params);
  const { t } = useTranslation();
  if (language !== "ar" && language !== "en") notFound();
  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col gap-6 px-4 py-8">
      <Link href={`/dashboard/articles/${id}/${language}`} className="inline-flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
        {t("versions.backToEditor")}
      </Link>
      <h1 className="flex items-center gap-2.5 font-display text-2xl font-bold"><Share2 className="size-6 text-primary" aria-hidden />{t("distribution.title")}</h1>
      <DistributionView id={id} language={language} />
    </main>
  );
}
