import { z } from "zod";

/** Redirects screen API (spec 08 §5, §3.5). Path rules are checked by the redirects module. */

export const listRedirectsQueryContract = z.object({
  q: z.string().trim().max(200).optional(),
  automatic: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export const addRedirectRequestContract = z
  .object({ fromPath: z.string().trim().min(1).max(500), toPath: z.string().trim().min(1).max(500) })
  .meta({ id: "AddRedirectRequest" });

export const updateRedirectRequestContract = z.object({ toPath: z.string().trim().min(1).max(500) }).meta({ id: "UpdateRedirectRequest" });

export const redirectContract = z
  .object({ id: z.uuid(), fromPath: z.string(), toPath: z.string(), isAutomatic: z.boolean(), createdAt: z.iso.datetime() })
  .meta({ id: "Redirect" });

export type RedirectDto = z.infer<typeof redirectContract>;
export type RedirectsQueryDto = { q?: string; automatic?: boolean; page?: number; pageSize?: number };
export type AddRedirectRequestDto = z.infer<typeof addRedirectRequestContract>;
