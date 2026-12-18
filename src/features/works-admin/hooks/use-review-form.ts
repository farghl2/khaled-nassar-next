"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { ReviewFieldsDto } from "@/shared/contracts/works.contract";
import { reportError } from "@/shared/lib/report-error";
import { reviewsService } from "../services/works.service";
import { useWorksErrorMessage } from "./use-works-errors";

/** Saves the review form and goes back to the reviews tab; an edit that hides the review says so. */
export function useSaveReview(id?: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({ fields, isVisible, wasVisible }: { fields: ReviewFieldsDto; isVisible?: boolean; wasVisible?: boolean }) =>
      (id ? reviewsService.update(id, fields) : reviewsService.create({ fields, ...(isVisible !== undefined ? { isVisible } : {}) })).then((review) => ({ review, wasVisible })),
    meta: { silent: true },
    onSuccess: ({ review, wasVisible }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
      toast.success(wasVisible && !review.isVisible ? t("worksAdmin.toasts.reviewHidden") : t("worksAdmin.toasts.saved"));
      router.push("/dashboard/works/reviews");
    },
  });
}

export function useDeleteReview(id: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const message = useWorksErrorMessage();
  return useMutation({
    mutationFn: () => reviewsService.remove(id),
    meta: { silent: true },
    onError: (error) => reportError(error, { source: "works", message: message(error) }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
      toast.success(t("worksAdmin.toasts.deleted"));
      router.push("/dashboard/works/reviews");
    },
  });
}
