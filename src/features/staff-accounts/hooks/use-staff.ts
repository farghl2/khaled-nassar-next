"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { CreateStaffRequestDto, UpdateStaffRequestDto } from "@/shared/contracts/staff.contract";
import { staffService, type StaffListParams } from "../services/staff.service";

export function useStaffList(params: StaffListParams) {
  return useQuery({
    queryKey: queryKeys.staff.list({ ...params }),
    queryFn: () => staffService.list(params),
  });
}

export function useStaffRoles() {
  return useQuery({
    queryKey: queryKeys.staff.roles(),
    queryFn: staffService.listRoles,
  });
}

export function useStaffMember(id: string) {
  return useQuery({
    queryKey: queryKeys.staff.detail(id),
    queryFn: () => staffService.getById(id),
    enabled: Boolean(id),
  });
}

export function useStaffActivity(id: string, page: number) {
  return useQuery({
    queryKey: queryKeys.staff.activity(id, page),
    queryFn: () => staffService.getActivity(id, page),
    enabled: Boolean(id),
  });
}

export function useStaffSignIns(id: string, page: number) {
  return useQuery({
    queryKey: queryKeys.staff.signIns(id, page),
    queryFn: () => staffService.getSignIns(id, page),
    enabled: Boolean(id),
  });
}

export function useCreateStaffMember() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: (payload: CreateStaffRequestDto) => staffService.create(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.staff.all });
      toast.success(t("team.create.created"));
    },
  });
}

export function useUpdateStaffMember(id: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: (payload: UpdateStaffRequestDto) => staffService.update(id, payload),
    onSuccess: async (updated) => {
      queryClient.setQueryData(queryKeys.staff.detail(id), updated);
      await queryClient.invalidateQueries({ queryKey: queryKeys.staff.all });
      toast.success(t("team.detail.saved"));
    },
  });
}

export function useResetStaffPassword(id: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: (password: string) => staffService.resetPassword(id, password),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.staff.detail(id) });
      toast.success(t("team.detail.resetPasswordSuccess"));
    },
  });
}

export function useResetStaffTwoFactor(id: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: () => staffService.resetTwoFactor(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.staff.detail(id) });
      toast.success(t("team.detail.resetTwoFactorSuccess"));
    },
  });
}

export function useSuspendStaffMember(id: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: () => staffService.suspend(id),
    onSuccess: async (updated) => {
      queryClient.setQueryData(queryKeys.staff.detail(id), updated);
      await queryClient.invalidateQueries({ queryKey: queryKeys.staff.all });
      toast.success(t("team.detail.suspendSuccess"));
    },
  });
}

export function useReactivateStaffMember(id: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: () => staffService.reactivate(id),
    onSuccess: async (updated) => {
      queryClient.setQueryData(queryKeys.staff.detail(id), updated);
      await queryClient.invalidateQueries({ queryKey: queryKeys.staff.all });
      toast.success(t("team.detail.reactivateSuccess"));
    },
  });
}

export function useRemoveStaffMember(id: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: () => staffService.remove(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.staff.all });
      toast.success(t("team.detail.removeSuccess"));
    },
  });
}
