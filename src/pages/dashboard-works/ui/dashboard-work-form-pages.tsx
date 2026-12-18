"use client";

import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { ReviewEdit, ReviewForm, WorkEdit, WorkForm } from "@/features/works-admin";
import { PageHeader } from "@/shared/components/common/page-header";
import { renderImagePicker } from "./slots";
import { useWorksAccess } from "./use-works-access";

/** /dashboard/works/new */
export function DashboardWorkNewPage() {
  const { t } = useTranslation();
  return (
    <Can permission="worksEdit" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("worksAdmin.works.new")} back={{ href: "/dashboard/works", label: t("worksAdmin.tabs.works") }} />
        <WorkForm renderImagePicker={renderImagePicker} />
      </div>
    </Can>
  );
}

/** /dashboard/works/[id]/edit */
export function DashboardWorkEditPage() {
  const { t } = useTranslation();
  const id = useParams<{ id: string }>()?.id ?? "";
  return (
    <Can permission="worksEdit" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("worksAdmin.works.edit")} back={{ href: "/dashboard/works", label: t("worksAdmin.tabs.works") }} />
        <WorkEdit id={id} renderImagePicker={renderImagePicker} />
      </div>
    </Can>
  );
}

/** /dashboard/works/reviews/new */
export function DashboardReviewNewPage() {
  const { t } = useTranslation();
  const access = useWorksAccess();
  return (
    <Can permission="reviewsEdit" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("worksAdmin.reviews.new")} back={{ href: "/dashboard/works/reviews", label: t("worksAdmin.tabs.reviews") }} />
        <ReviewForm canShow={access.reviewsShow} />
      </div>
    </Can>
  );
}

/** /dashboard/works/reviews/[id]/edit */
export function DashboardReviewEditPage() {
  const { t } = useTranslation();
  const id = useParams<{ id: string }>()?.id ?? "";
  const access = useWorksAccess();
  return (
    <Can permission="reviewsEdit" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("worksAdmin.reviews.edit")} back={{ href: "/dashboard/works/reviews", label: t("worksAdmin.tabs.reviews") }} />
        <ReviewEdit id={id} canShow={access.reviewsShow} />
      </div>
    </Can>
  );
}
