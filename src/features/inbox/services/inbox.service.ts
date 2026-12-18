import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type {
  BulkContactMessagesRequestDto,
  BulkResultDto,
  ContactMessageDto,
  ContactMessageListItemDto,
  ContactMessagesMeta,
  ContactMessagesQueryDto,
  InboxCountsDto,
  UpdateContactMessageRequestDto,
} from "@/shared/contracts/readers.contract";

export type ContactMessagePage = { items: ContactMessageListItemDto[]; meta: ContactMessagesMeta };

/** Every inbox and contact-message call of the dashboard (spec 09 §5, §8). */
export const inboxService = {
  async counts(): Promise<InboxCountsDto> {
    const response = await httpClient.get<ApiResponse<InboxCountsDto>>(API_ENDPOINTS.inbox.counts);
    return response.data.data;
  },

  async list(query: ContactMessagesQueryDto): Promise<ContactMessagePage> {
    const params = {
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
      ...(query.status ? { status: query.status } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(query.spam !== undefined ? { spam: String(query.spam) } : {}),
      ...(query.q ? { q: query.q } : {}),
    };
    const response = await httpClient.get<ApiResponse<ContactMessageListItemDto[], ContactMessagesMeta>>(API_ENDPOINTS.contactMessages.list, { params });
    return { items: response.data.data, meta: response.data.meta ?? { page: params.page, pageSize: params.pageSize, total: response.data.data.length, unread: 0 } };
  },

  async get(id: string): Promise<ContactMessageDto> {
    const response = await httpClient.get<ApiResponse<ContactMessageDto>>(API_ENDPOINTS.contactMessages.detail(id));
    return response.data.data;
  },

  async update(id: string, changes: UpdateContactMessageRequestDto): Promise<ContactMessageDto> {
    const response = await httpClient.patch<ApiResponse<ContactMessageDto>>(API_ENDPOINTS.contactMessages.detail(id), changes);
    return response.data.data;
  },

  async bulk(payload: BulkContactMessagesRequestDto): Promise<BulkResultDto> {
    const response = await httpClient.post<ApiResponse<BulkResultDto>>(API_ENDPOINTS.contactMessages.bulk, payload);
    return response.data.data;
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.contactMessages.detail(id));
  },
};
