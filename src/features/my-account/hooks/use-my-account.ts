"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { CurrentActorDto, MySessionDto } from "@/shared/contracts/auth.contract";
import { directionOf } from "@/shared/config/languages";
import { reportError } from "@/shared/lib/report-error";
import { myAccountService } from "../services/my-account.service";

export function useMyProfile() {
  return useQuery({
    queryKey: queryKeys.auth.me(),
    queryFn: myAccountService.getMe,
    staleTime: 60_000,
  });
}

export function useMySessions() {
  return useQuery({
    queryKey: queryKeys.auth.sessions(),
    queryFn: myAccountService.listSessions,
  });
}

export function useUpdateDashboardLanguage() {
  const queryClient = useQueryClient();
  const { i18n, t } = useTranslation();

  return useMutation({
    mutationFn: myAccountService.updateLanguage,
    onMutate: async (nextLanguage) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.auth.me() });
      const previous = queryClient.getQueryData<CurrentActorDto>(queryKeys.auth.me());
      const prevLang: "ar" | "en" = i18n.language === "en" ? "en" : "ar";

      if (previous) {
        queryClient.setQueryData<CurrentActorDto>(queryKeys.auth.me(), { ...previous, dashboardLanguage: nextLanguage });
      }
      await i18n.changeLanguage(nextLanguage);
      document.documentElement.lang = nextLanguage;
      document.documentElement.dir = directionOf(nextLanguage);

      return { previous, prevLang };
    },
    onError: async (error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.auth.me(), context.previous);
      }
      if (context?.prevLang) {
        await i18n.changeLanguage(context.prevLang);
        document.documentElement.lang = context.prevLang;
        document.documentElement.dir = directionOf(context.prevLang);
      }
      reportError(error, { source: "useUpdateDashboardLanguage" });
    },
    onSuccess: (actor) => {
      queryClient.setQueryData(queryKeys.auth.me(), actor);
      toast.success(t("account.language.saved"));
    },
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: myAccountService.revokeSession,
    onMutate: async (sessionId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.auth.sessions() });
      const previous = queryClient.getQueryData<MySessionDto[]>(queryKeys.auth.sessions());
      if (previous) {
        queryClient.setQueryData<MySessionDto[]>(
          queryKeys.auth.sessions(),
          previous.filter((s) => s.id !== sessionId),
        );
      }
      return { previous };
    },
    onError: (error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.auth.sessions(), context.previous);
      reportError(error, { source: "useRevokeSession" });
    },
    onSuccess: () => {
      toast.success(t("account.sessions.revoked"));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.sessions() });
    },
  });
}

export function useRevokeOtherSessions() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: myAccountService.revokeOtherSessions,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: queryKeys.auth.sessions() });
      const previous = queryClient.getQueryData<MySessionDto[]>(queryKeys.auth.sessions());
      if (previous) {
        queryClient.setQueryData<MySessionDto[]>(
          queryKeys.auth.sessions(),
          previous.filter((s) => s.current),
        );
      }
      return { previous };
    },
    onError: (error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.auth.sessions(), context.previous);
      reportError(error, { source: "useRevokeOtherSessions" });
    },
    onSuccess: () => {
      toast.success(t("account.sessions.revokedOthers"));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.sessions() });
    },
  });
}
