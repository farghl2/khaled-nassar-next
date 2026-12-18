"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { ReportQueryDto, SaveFollowerCountsRequestDto } from "@/shared/contracts/analytics.contract";
import { apiErrorOf } from "@/shared/lib/api-error";
import { reportError } from "@/shared/lib/report-error";
import { followerCountsService } from "../services/follower-counts.service";

const LIST = "/dashboard/analytics/followers";

function useReport() {
  const { t } = useTranslation();
  return (error: unknown) => {
    const code = apiErrorOf(error).code;
    const message = code === "FOLLOWER_ENTRY_INVALID" ? t("followers.errors.invalid") : code === "FOLLOWER_COUNT_NOT_FOUND" ? t("followers.errors.notFound") : t("followers.errors.generic");
    reportError(error, { source: "followers", message });
  };
}

export function useFollowerCounts(query: ReportQueryDto) {
  return useQuery({ queryKey: queryKeys.analytics.followers(query), queryFn: () => followerCountsService.list(query), placeholderData: keepPreviousData });
}

export function useFollowerCount(id: string) {
  return useQuery({ queryKey: [...queryKeys.analytics.all, "follower", id], queryFn: () => followerCountsService.get(id), enabled: Boolean(id), retry: false });
}

/** Saving, correcting and deleting all go back to the list and refresh every analytics report (the WhatsApp KPI). */
function useFollowerMutation<TInput>(run: (input: TInput) => Promise<unknown>, done: "saved" | "updated" | "deleted") {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const report = useReport();
  return useMutation({
    mutationFn: run,
    meta: { silent: true },
    onError: report,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
      toast.success(t(`followers.${done}`));
      router.push(LIST);
    },
  });
}

export const useSaveFollowerCounts = () => useFollowerMutation((payload: SaveFollowerCountsRequestDto) => followerCountsService.save(payload), "saved");
export const useUpdateFollowerCount = (id: string) => useFollowerMutation((followers: number) => followerCountsService.update(id, followers), "updated");
export const useDeleteFollowerCount = (id: string) => useFollowerMutation(() => followerCountsService.remove(id), "deleted");
