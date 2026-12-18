"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { ReviewsList, WorksList, WorksTabs } from "@/features/works-admin";
import { PageHeader } from "@/shared/components/common/page-header";
import { useWorksAccess } from "./use-works-access";

/** /dashboard/works (A-WORK-01, spec 10 §8). */
export function DashboardWorksPage() {
  const { t } = useTranslation();
  const access = useWorksAccess();
  return (
    <Can permission="worksEdit" fallback={access.reviews ? <DashboardReviewsPage /> : <NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("worksAdmin.title")} />
        <WorksTabs active="works" can={access} />
        <WorksList />
      </div>
    </Can>
  );
}

/** /dashboard/works/reviews (A-WORK-02); also what a reviews-only role sees at /dashboard/works. */
export function DashboardReviewsPage() {
  const { t } = useTranslation();
  const access = useWorksAccess();
  if (!access.ready) return null;
  if (!access.reviews) return <NoAccessScreen />;
  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader title={t("worksAdmin.title")} />
      <WorksTabs active="reviews" can={access} />
      <ReviewsList canShow={access.reviewsShow} canEdit={access.reviewsEdit} />
    </div>
  );
}
