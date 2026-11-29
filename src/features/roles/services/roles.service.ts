import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type {
  CreateRoleRequestDto,
  PermissionGroupCatalogDto,
  RoleDto,
  UpdateRoleRequestDto,
} from "@/shared/contracts/roles.contract";

export const rolesService = {
  async listPermissions(): Promise<PermissionGroupCatalogDto[]> {
    const response = await httpClient.get<ApiResponse<PermissionGroupCatalogDto[]>>(API_ENDPOINTS.permissions);
    return response.data.data;
  },

  async listRoles(): Promise<RoleDto[]> {
    const response = await httpClient.get<ApiResponse<RoleDto[]>>(API_ENDPOINTS.roles.list);
    return response.data.data;
  },

  async getRole(id: string): Promise<RoleDto> {
    const response = await httpClient.get<ApiResponse<RoleDto>>(API_ENDPOINTS.roles.detail(id));
    return response.data.data;
  },

  async createRole(payload: CreateRoleRequestDto): Promise<RoleDto> {
    const response = await httpClient.post<ApiResponse<RoleDto>>(API_ENDPOINTS.roles.list, payload);
    return response.data.data;
  },

  async updateRole(id: string, payload: UpdateRoleRequestDto): Promise<RoleDto> {
    const response = await httpClient.patch<ApiResponse<RoleDto>>(API_ENDPOINTS.roles.detail(id), payload);
    return response.data.data;
  },

  async deleteRole(id: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.roles.detail(id));
  },
};
