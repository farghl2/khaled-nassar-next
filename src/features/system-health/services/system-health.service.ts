import { httpClient } from "@/shared/api/http-client";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type { SystemHealth } from "../types/system-health.types";

/** A degraded report comes with 503; it is still a valid answer, not an error. */
const acceptHealthyOrDegraded = (status: number): boolean => (status >= 200 && status < 300) || status === 503;

export const systemHealthService = {
  async getStatus(): Promise<SystemHealth> {
    const response = await httpClient.get<ApiResponse<SystemHealth>>(API_ENDPOINTS.health, {
      validateStatus: acceptHealthyOrDegraded,
    });
    return response.data.data;
  },
};
