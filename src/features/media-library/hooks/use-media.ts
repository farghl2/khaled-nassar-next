"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import { reportError } from "@/shared/lib/report-error";
import { mediaService } from "../services/media.service";
import type { UpdateMediaInput } from "../types/media.types";

export function useMedia(id: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.media.detail(id),
    queryFn: () => mediaService.get(id),
    enabled: enabled && Boolean(id),
    refetchInterval: (query) => (query.state.data?.status === "processing" ? 3000 : false),
  });
}

export function useUpdateMedia(id: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: (payload: UpdateMediaInput) => mediaService.update(id, payload),
    meta: { silent: true },
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.media.detail(id), (prev: unknown) =>
        prev && typeof prev === "object" ? { ...prev, ...updated } : updated,
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.media.all });
      toast.success(t("media.messages.updated"));
    },
    onError: (error) => {
      reportError(error, { source: "useUpdateMedia" });
    },
  });
}

export function useDeleteMedia(options: { redirectToLibrary?: boolean } = {}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: (id: string) => mediaService.remove(id),
    meta: { silent: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.media.all });
      toast.success(t("media.messages.deleted"));
      if (options.redirectToLibrary) {
        router.push("/dashboard/media");
      }
    },
    onError: (error) => {
      reportError(error, { source: "useDeleteMedia" });
    },
  });
}

export function usePrivateMediaLink() {
  return useMutation({
    mutationFn: (id: string) => mediaService.privateLink(id),
    meta: { silent: true },
    onSuccess: ({ url }) => {
      window.open(url, "_blank", "noopener,noreferrer");
    },
    onError: (error) => {
      reportError(error, { source: "usePrivateMediaLink" });
    },
  });
}
