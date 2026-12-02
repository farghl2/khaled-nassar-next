"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { CreateSectionRequestDto, SectionAdminDto, UpdateSectionRequestDto } from "@/shared/contracts/sections.contract";
import { reportError } from "@/shared/lib/report-error";
import { sectionsService } from "../services/sections.service";
import { sectionErrorMessage } from "./section-error-message";

export function useSections(enabled = true) {
  return useQuery({ queryKey: queryKeys.sections.list(), queryFn: () => sectionsService.list(), enabled });
}

export function useSection(id: string) {
  return useQuery({ queryKey: queryKeys.sections.detail(id), queryFn: () => sectionsService.get(id), enabled: Boolean(id), meta: { silent: true } });
}

/** Errors are reported here (silent in the global handler) so the toast is in the dashboard language. */
function useReport() {
  const { t } = useTranslation();
  return (error: unknown) => reportError(error, { source: "sections", message: sectionErrorMessage(t, error) });
}

export function useCreateSection() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const report = useReport();
  return useMutation({
    mutationFn: (payload: CreateSectionRequestDto) => sectionsService.create(payload),
    meta: { silent: true },
    onError: report,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.sections.all });
      toast.success(t("taxonomy.sections.created"));
      router.push("/dashboard/sections");
    },
  });
}

export function useUpdateSection(id: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const report = useReport();
  return useMutation({
    mutationFn: (payload: UpdateSectionRequestDto) => sectionsService.update(id, payload),
    meta: { silent: true },
    onError: report,
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.sections.detail(id), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.sections.list() });
      toast.success(t("taxonomy.sections.updated"));
    },
  });
}

/** Optimistic reorder (Rule 4): the list moves at once and rolls back if the server refuses. */
export function useReorderSections() {
  const queryClient = useQueryClient();
  const report = useReport();
  const key = queryKeys.sections.list();
  return useMutation({
    mutationFn: (ordered: SectionAdminDto[]) => sectionsService.reorder(ordered.map((section) => section.id)),
    meta: { silent: true },
    onMutate: async (ordered) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<SectionAdminDto[]>(key);
      queryClient.setQueryData<SectionAdminDto[]>(key, ordered.map((section, index) => ({ ...section, menuPosition: index + 1 })));
      return { previous };
    },
    onError: (error, _ordered, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      report(error);
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  });
}

export function useDeleteSection(id: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const report = useReport();
  return useMutation({
    mutationFn: () => sectionsService.remove(id),
    meta: { silent: true },
    onError: report,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.sections.all });
      toast.success(t("taxonomy.sections.deleted"));
      router.push("/dashboard/sections");
    },
  });
}

export function useMoveAndDeleteSection(id: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const report = useReport();
  return useMutation({
    mutationFn: (toSectionId: string) => sectionsService.moveAndDelete(id, toSectionId),
    meta: { silent: true },
    onError: report,
    onSuccess: ({ movedArticleCount }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.sections.all });
      toast.success(t("taxonomy.sections.delete.moved", { count: movedArticleCount }));
      router.push("/dashboard/sections");
    },
  });
}
