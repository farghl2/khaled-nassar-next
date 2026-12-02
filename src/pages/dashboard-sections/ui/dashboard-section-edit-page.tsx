"use client";

import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { SectionDeleteCard, SectionForm, SectionFormSkeleton, useSection } from "@/features/sections";
import { SectionsPageHeader } from "./sections-page-header";

export function DashboardSectionEditPage() {
  const { t } = useTranslation();
  const id = useParams<{ id: string }>()?.id ?? "";
  const { data: section, isPending, isError } = useSection(id);
  return (
    <Can permission="taxonomy" fallback={<NoAccessScreen />}>
      <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-4 pt-10 pb-28 sm:pb-10">
        <SectionsPageHeader title={t("taxonomy.sections.editTitle")} back={{ href: "/dashboard/sections", label: t("taxonomy.sections.backToList") }} />
        {isPending ? <SectionFormSkeleton /> : null}
        {isError ? <p className="rounded-lg border border-border bg-card p-6">{t("taxonomy.errors.sectionNotFound")}</p> : null}
        {section ? (
          <>
            <SectionForm key={section.updatedAt} section={section} />
            <SectionDeleteCard section={section} />
          </>
        ) : null}
      </main>
    </Can>
  );
}
