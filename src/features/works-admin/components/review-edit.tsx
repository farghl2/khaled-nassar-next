"use client";

import { useTranslation } from "react-i18next";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useDeleteReview } from "../hooks/use-review-form";
import { useReview } from "../hooks/use-works";
import { DeleteCard } from "./delete-card";
import { ReviewForm } from "./review-form";

/** "Edit review": the form, then Delete (a shown review also needs reviewsShow; the server says so). */
export function ReviewEdit({ id, canShow }: { id: string; canShow: boolean }) {
  const { t } = useTranslation();
  const { data: review, isPending } = useReview(id);
  const remove = useDeleteReview(id);
  if (isPending) return <Skeleton className="h-96 w-full rounded-xl" aria-busy="true" />;
  if (!review) return <p className="text-muted-foreground">{t("worksAdmin.errors.notFound")}</p>;
  return (
    <div className="flex flex-col gap-4">
      <ReviewForm review={review} canShow={canShow} />
      <DeleteCard id="review" text={t("worksAdmin.reviews.deleteText")} confirmText={t("worksAdmin.reviews.deleteConfirm")} busy={remove.isPending} onDelete={() => remove.mutate()} />
    </div>
  );
}
