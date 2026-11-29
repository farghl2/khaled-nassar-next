"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { CreateRoleRequestDto, UpdateRoleRequestDto } from "@/shared/contracts/roles.contract";
import { rolesService } from "../services/roles.service";

export function usePermissionsCatalog(enabled = true) {
  return useQuery({
    queryKey: queryKeys.roles.permissions(),
    queryFn: () => rolesService.listPermissions(),
    enabled,
  });
}

export function useRolesList(enabled = true) {
  return useQuery({
    queryKey: queryKeys.roles.list(),
    queryFn: () => rolesService.listRoles(),
    enabled,
  });
}

export function useRoleDetail(id: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.roles.detail(id),
    queryFn: () => rolesService.getRole(id),
    enabled: enabled && Boolean(id),
  });
}

export function useCreateRole() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: (payload: CreateRoleRequestDto) => rolesService.createRole(payload),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.roles.all });
      toast.success(t("roles.messages.created"));
      router.push(`/dashboard/roles/${created.id}`);
    },
  });
}

export function useUpdateRole(id: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: (payload: UpdateRoleRequestDto) => rolesService.updateRole(id, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.roles.detail(id), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.roles.list() });
      toast.success(t("roles.messages.updated"));
    },
  });
}

export function useDeleteRole(id: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: () => rolesService.deleteRole(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.roles.all });
      toast.success(t("roles.messages.deleted"));
      router.push("/dashboard/roles");
    },
  });
}
