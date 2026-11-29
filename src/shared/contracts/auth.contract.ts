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

export const changePasswordRequestContract = z
  .object({ currentPassword: z.string().max(256).optional(), newPassword: z.string().min(1).max(256) })
  .meta({ id: "ChangePasswordRequest" });

export const twoFactorSetupContract = z
  .object({
    otpauthUrl: z.string(),
    /** QR code of otpauthUrl as an SVG document, for the set-up screen. */
    qrSvg: z.string(),
    /** For typing into the app by hand when the camera can't scan. */
    secret: z.string(),
  })
  .meta({ id: "TwoFactorSetup" });

export const twoFactorSetupResponseContract = z.object({ data: twoFactorSetupContract });

export const twoFactorConfirmRequestContract = z.object({ code: z.string().trim().regex(/^\d{6}$/) }).meta({ id: "TwoFactorConfirmRequest" });

export const backupCodesResponseContract = z.object({ data: z.object({ backupCodes: z.array(z.string()) }) });

/** Either a 6-digit code from the app, or one backup code. */
export const twoFactorVerifyRequestContract = z
  .object({ code: z.string().trim().regex(/^\d{6}$/).optional(), backupCode: z.string().trim().min(8).max(20).optional() })
  .refine((body) => Boolean(body.code) !== Boolean(body.backupCode), { message: "Send a code or a backup code", path: ["code"] })
  .meta({ id: "TwoFactorVerifyRequest" });

export const updateMyPreferencesRequestContract = z
  .object({ dashboardLanguage: z.enum(["ar", "en"]) })
  .meta({ id: "UpdateMyPreferencesRequest" });

export const mySessionContract = z
  .object({
    id: z.uuid(),
    device: z.string().nullable(),
    country: z.string().nullable(),
    createdAt: z.iso.datetime(),
    lastSeenAt: z.iso.datetime(),
    current: z.boolean(),
  })
  .meta({ id: "MySession" });

export const mySessionsResponseContract = z.object({ data: z.array(mySessionContract) });

export const regenerateBackupCodesRequestContract = z
  .object({ code: z.string().trim().regex(/^\d{6}$/) })
  .meta({ id: "RegenerateBackupCodesRequest" });

export type MySessionDto = z.infer<typeof mySessionContract>;
export type UpdateMyPreferencesRequestDto = z.infer<typeof updateMyPreferencesRequestContract>;
