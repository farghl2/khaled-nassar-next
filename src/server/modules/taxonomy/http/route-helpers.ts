import { z } from "zod";

export const NO_STORE = { "Cache-Control": "no-store" };
export const idParamSchema = z.object({ id: z.uuid() });
export type IdRouteContext = { params: Promise<{ id: string }> };

export async function readJson(request: Request): Promise<unknown> {
  return request.json().catch(() => ({}));
}

export function queryOf(request: Request): Record<string, string> {
  return Object.fromEntries(new URL(request.url).searchParams);
}
