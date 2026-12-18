"use client";

import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { ReviewDisplayRequestDto, ReviewDto, UpdateWorkRequestDto, WorkDto, WorkFieldsDto } from "@/shared/contracts/works.contract";
import { reportError } from "@/shared/lib/report-error";
import { applyDisplay, patchById } from "../lib/reorder";
import { reviewsService, worksService } from "../services/works.service";
import { useWorksErrorMessage } from "./use-works-errors";

export const useWorks = () => useQuery({ queryKey: queryKeys.works.list(), queryFn: worksService.list });
export const useWork = (id: string) => useQuery({ queryKey: queryKeys.works.detail(id), queryFn: () => worksService.get(id), enabled: Boolean(id), retry: false });
export const useReviews = () => useQuery({ queryKey: queryKeys.reviews.list(), queryFn: reviewsService.list });
export const useReview = (id: string) => useQuery({ queryKey: queryKeys.reviews.detail(id), queryFn: () => reviewsService.get(id), enabled: Boolean(id), retry: false });

/** A change shown in the list at once and rolled back with a message when the server refuses it (Rule 4). */
function useOptimistic<T, Vars>(key: QueryKey, apply: (list: T[] | undefined, vars: Vars) => T[] | undefined, run: (vars: Vars) => Promise<unknown>) {
  const queryClient = useQueryClient();
  const message = useWorksErrorMessage();
  return useMutation({
    mutationFn: run,
    meta: { silent: true },
    onMutate: async (vars: Vars) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<T[]>(key);
      queryClient.setQueryData<T[] | undefined>(key, apply(before, vars));
      return { before };
    },
    onError: (error, _vars, context) => {
      queryClient.setQueryData(key, context?.before);
      reportError(error, { source: "works", message: message(error) });
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  });
}

export const useWorkFlags = () =>
  useOptimistic<WorkDto, { id: string; flags: { isVisible?: boolean; isFeatured?: boolean } }>(queryKeys.works.list(), (list, { id, flags }) => patchById(list, id, flags), ({ id, flags }) => worksService.update(id, { flags }));
export const useReorderWorks = () => useOptimistic<WorkDto, WorkDto[]>(queryKeys.works.list(), (_list, next) => next, (next) => worksService.reorder(next.map((work) => work.id)));
export const useReviewDisplay = () =>
  useOptimistic<ReviewDto, { id: string } & ReviewDisplayRequestDto>(queryKeys.reviews.list(), (list, { id, ...change }) => applyDisplay(list, id, change), ({ id, ...change }) => reviewsService.display(id, change));
export const useReorderReviews = () => useOptimistic<ReviewDto, ReviewDto[]>(queryKeys.reviews.list(), (_list, next) => next, (next) => reviewsService.reorder(next.map((review) => review.id)));

/** Saves a form and goes back to its list; field errors stay on the form. */
export function useSaveWork(id?: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (fields: WorkFieldsDto) => (id ? worksService.update(id, { fields } satisfies UpdateWorkRequestDto) : worksService.create(fields)),
    meta: { silent: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.works.all });
      toast.success(t("worksAdmin.toasts.saved"));
      router.push("/dashboard/works");
    },
  });
}

export function useDeleteWork(id: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const message = useWorksErrorMessage();
  return useMutation({
    mutationFn: () => worksService.remove(id),
    meta: { silent: true },
    onError: (error) => reportError(error, { source: "works", message: message(error) }),
    onSuccess: ({ unlinkedReviews }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.works.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
      toast.success(unlinkedReviews > 0 ? t("worksAdmin.toasts.deletedUnlinked", { count: unlinkedReviews }) : t("worksAdmin.toasts.deleted"));
      router.push("/dashboard/works");
    },
  });
}
