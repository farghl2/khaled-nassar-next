import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type { DeleteReaderDataRequestDto, DeleteReaderDataResultDto, ReaderDataMatchDto } from "@/shared/contracts/readers.contract";

/** "Find and delete reader data" (T-LEGAL-02, owner only, spec 09 §4). */
export const readerDataService = {
  async find(q: string, requestId?: string): Promise<ReaderDataMatchDto[]> {
    const response = await httpClient.get<ApiResponse<ReaderDataMatchDto[]>>(API_ENDPOINTS.readerData.find, { params: { q, ...(requestId ? { requestId } : {}) } });
    return response.data.data;
  },

  async remove(payload: DeleteReaderDataRequestDto): Promise<DeleteReaderDataResultDto> {
    const response = await httpClient.post<ApiResponse<DeleteReaderDataResultDto>>(API_ENDPOINTS.readerData.delete, payload);
    return response.data.data;
  },
};
