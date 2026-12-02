import { isAxiosError } from "axios";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";

/** The error code and meta of a failed API call, if the server sent the error envelope. */
export function apiErrorOf(error: unknown): { code?: string; meta?: Record<string, unknown> } {
  if (!isAxiosError<ApiErrorBody>(error)) return {};
  const body = error.response?.data;
  return { code: body?.error?.code, meta: body?.meta };
}
