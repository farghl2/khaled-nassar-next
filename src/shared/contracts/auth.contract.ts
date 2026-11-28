import { z } from "zod";
import { ALL_PERMISSIONS } from "@/shared/vocabulary/permissions";

/** Sign-in and the current staff member (spec 01 §5). Shared by routes, OpenAPI and the dashboard. */
export const signInRequestContract = z
  .object({
    email: z.string().trim().max(254).pipe(z.email()),
    password: z.string().min(1).max(256),
  })
  .meta({ id: "SignInRequest" });

export const signInStepContract = z.enum(["change_password", "setup_two_factor", "verify_two_factor", "done"]).meta({ id: "SignInStep" });

export const signInResponseContract = z.object({ data: z.object({ next: signInStepContract }) });

export const currentActorContract = z
  .object({
    id: z.uuid(),
    name: z.string(),
    email: z.string(),
    role: z.object({ key: z.string(), nameAr: z.string(), nameEn: z.string() }),
    isOwner: z.boolean(),
    permissions: z.array(z.enum(ALL_PERMISSIONS as [string, ...string[]])),
    dashboardLanguage: z.enum(["ar", "en"]),
  })
  .meta({ id: "CurrentActor" });

export const currentActorResponseContract = z.object({ data: currentActorContract });

export type SignInRequestDto = z.infer<typeof signInRequestContract>;
export type SignInStepDto = z.infer<typeof signInStepContract>;
export type CurrentActorDto = z.infer<typeof currentActorContract>;
