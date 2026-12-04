import type { ApiErrorBody, ApiResponse } from "@/shared/contracts/api-envelope";

/** Success response in the shared envelope: { data, message?, meta? }. */
export function jsonOk<TData>(data: TData, init: ResponseInit & { message?: string; meta?: Record<string, unknown> } = {}): Response {
  const { message, meta, ...responseInit } = init;
  const body: ApiResponse<TData> = { data, ...(message ? { message } : {}), ...(meta ? { meta } : {}) };
  return Response.json(body, responseInit);
}

/** Error response in the shared envelope: { error: { code, message, fieldErrors? }, meta? }. */
export function jsonError(
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string[]>,
  meta?: Record<string, unknown>,
): Response {
  const body: ApiErrorBody = { error: { code, message, ...(fieldErrors ? { fieldErrors } : {}) }, ...(meta ? { meta } : {}) };
  return Response.json(body, { status });
}
