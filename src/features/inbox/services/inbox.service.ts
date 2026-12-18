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
import type {
  BulkProofreadingRequestsDto,
  ProofreadingRequestDto,
  ProofreadingRequestListItemDto,
  ProofreadingRequestsQueryDto,
  SampleLinkDto,
  UpdateProofreadingRequestDto,
} from "@/shared/contracts/proofreading-requests.contract";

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

export type ProofreadingRequestPage = { items: ProofreadingRequestListItemDto[]; meta: ContactMessagesMeta };

/** The proofreading requests tab's calls (spec 10 §5). */
export const requestsService = {
  async list(query: ProofreadingRequestsQueryDto): Promise<ProofreadingRequestPage> {
    const params = {
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
      ...(query.status ? { status: query.status } : {}),
      ...(query.spam !== undefined ? { spam: String(query.spam) } : {}),
      ...(query.q ? { q: query.q } : {}),
    };
    const response = await httpClient.get<ApiResponse<ProofreadingRequestListItemDto[], ContactMessagesMeta>>(API_ENDPOINTS.proofreadingRequests.list, { params });
    return { items: response.data.data, meta: response.data.meta ?? { page: params.page, pageSize: params.pageSize, total: response.data.data.length, unread: 0 } };
  },

  async get(id: string): Promise<ProofreadingRequestDto> {
    const response = await httpClient.get<ApiResponse<ProofreadingRequestDto>>(API_ENDPOINTS.proofreadingRequests.detail(id));
    return response.data.data;
  },

  async update(id: string, changes: UpdateProofreadingRequestDto): Promise<ProofreadingRequestDto> {
    const response = await httpClient.patch<ApiResponse<ProofreadingRequestDto>>(API_ENDPOINTS.proofreadingRequests.detail(id), changes);
    return response.data.data;
  },

  async bulk(payload: BulkProofreadingRequestsDto): Promise<BulkResultDto> {
    const response = await httpClient.post<ApiResponse<BulkResultDto>>(API_ENDPOINTS.proofreadingRequests.bulk, payload);
    return response.data.data;
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.proofreadingRequests.detail(id));
  },

  async sampleLink(id: string): Promise<SampleLinkDto> {
    const response = await httpClient.post<ApiResponse<SampleLinkDto>>(API_ENDPOINTS.proofreadingRequests.sampleLink(id));
    return response.data.data;
  },
};
