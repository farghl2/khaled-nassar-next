import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type {
  CreateStaffRequestDto,
  StaffActivityEntryDto,
  StaffMemberDto,
  StaffPaginationMetaDto,
  StaffRoleSummaryDto,
  StaffSignInEntryDto,
  StaffStatusDto,
  UpdateStaffRequestDto,
} from "@/shared/contracts/staff.contract";

export interface StaffListParams {
  q?: string;
  status?: StaffStatusDto;
  roleId?: string;
  page?: number;
}

export interface PagedResult<T> {
  items: T[];
  meta: StaffPaginationMetaDto;
}

export const staffService = {
  async list(params: StaffListParams = {}): Promise<PagedResult<StaffMemberDto>> {
    const res = await httpClient.get<ApiResponse<StaffMemberDto[], StaffPaginationMetaDto>>(API_ENDPOINTS.staff.list, {
      params,
    });
    return {
      items: res.data.data,
      meta: res.data.meta ?? { page: 1, pageSize: 20, total: res.data.data.length, totalPages: 1 },
    };
  },

  async listRoles(): Promise<StaffRoleSummaryDto[]> {
    const res = await httpClient.get<ApiResponse<StaffRoleSummaryDto[]>>(API_ENDPOINTS.staff.roles);
    return res.data.data;
  },

  async create(payload: CreateStaffRequestDto): Promise<StaffMemberDto> {
    const res = await httpClient.post<ApiResponse<StaffMemberDto>>(API_ENDPOINTS.staff.list, payload);
    return res.data.data;
  },

  async getById(id: string): Promise<StaffMemberDto> {
    const res = await httpClient.get<ApiResponse<StaffMemberDto>>(API_ENDPOINTS.staff.detail(id));
    return res.data.data;
  },

  async update(id: string, payload: UpdateStaffRequestDto): Promise<StaffMemberDto> {
    const res = await httpClient.patch<ApiResponse<StaffMemberDto>>(API_ENDPOINTS.staff.detail(id), payload);
    return res.data.data;
  },

  async resetPassword(id: string, password: string): Promise<void> {
    await httpClient.post(API_ENDPOINTS.staff.resetPassword(id), { password });
  },

  async resetTwoFactor(id: string): Promise<void> {
    await httpClient.post(API_ENDPOINTS.staff.resetTwoFactor(id));
  },

  async suspend(id: string): Promise<StaffMemberDto> {
    const res = await httpClient.post<ApiResponse<StaffMemberDto>>(API_ENDPOINTS.staff.suspend(id));
    return res.data.data;
  },

  async reactivate(id: string): Promise<StaffMemberDto> {
    const res = await httpClient.post<ApiResponse<StaffMemberDto>>(API_ENDPOINTS.staff.reactivate(id));
    return res.data.data;
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.staff.detail(id));
  },

  async getActivity(id: string, page = 1): Promise<PagedResult<StaffActivityEntryDto>> {
    const res = await httpClient.get<ApiResponse<StaffActivityEntryDto[], StaffPaginationMetaDto>>(
      API_ENDPOINTS.staff.activity(id),
      { params: { page } },
    );
    return {
      items: res.data.data,
      meta: res.data.meta ?? { page, pageSize: 20, total: res.data.data.length, totalPages: 1 },
    };
  },

  async getSignIns(id: string, page = 1): Promise<PagedResult<StaffSignInEntryDto>> {
    const res = await httpClient.get<ApiResponse<StaffSignInEntryDto[], StaffPaginationMetaDto>>(
      API_ENDPOINTS.staff.signIns(id),
      { params: { page } },
    );
    return {
      items: res.data.data,
      meta: res.data.meta ?? { page, pageSize: 20, total: res.data.data.length, totalPages: 1 },
    };
  },
};
