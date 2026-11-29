import { z } from "zod";

/** Staff account management contracts (spec 01 §5). Shared by routes, OpenAPI and the dashboard. */
export const staffStatusContract = z.enum(["active", "suspended", "expired"]).meta({ id: "StaffStatus" });

export const staffRoleSummaryContract = z
  .object({
    id: z.uuid(),
    key: z.string(),
    nameAr: z.string(),
    nameEn: z.string(),
  })
  .meta({ id: "StaffRoleSummary" });

export const staffMemberContract = z
  .object({
    id: z.uuid(),
    name: z.string(),
    email: z.string(),
    role: staffRoleSummaryContract,
    isOwner: z.boolean(),
    status: staffStatusContract,
    mustChangePassword: z.boolean(),
    twoFactorEnabled: z.boolean(),
    accessEndsAt: z.iso.datetime().nullable(),
    lastSignInAt: z.iso.datetime().nullable(),
    lockedUntil: z.iso.datetime().nullable(),
    removedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: "StaffMember" });

export const staffPaginationMetaContract = z
  .object({
    page: z.number().int().min(1),
    pageSize: z.number().int().min(1),
    total: z.number().int().min(0),
    totalPages: z.number().int().min(0),
  })
  .meta({ id: "StaffPaginationMeta" });

export const staffListQueryContract = z.object({
  q: z.string().trim().max(120).optional(),
  status: staffStatusContract.optional(),
  roleId: z.uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export const staffPageQueryContract = z.object({
  page: z.coerce.number().int().min(1).default(1),
});

export const staffListResponseContract = z.object({
  data: z.array(staffMemberContract),
  meta: staffPaginationMetaContract,
});

export const staffMemberResponseContract = z.object({
  data: staffMemberContract,
});

export const staffRolesResponseContract = z.object({
  data: z.array(staffRoleSummaryContract),
});

export const createStaffRequestContract = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().max(254).pipe(z.email()),
    password: z.string().min(1).max(256),
    roleId: z.uuid(),
    accessEndsAt: z.iso.datetime().nullable().optional(),
    mustChangePassword: z.boolean().default(true),
  })
  .meta({ id: "CreateStaffRequest" });

export const updateStaffRequestContract = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    roleId: z.uuid().optional(),
    accessEndsAt: z.iso.datetime().nullable().optional(),
  })
  .meta({ id: "UpdateStaffRequest" });

export const resetStaffPasswordRequestContract = z
  .object({
    password: z.string().min(1).max(256),
  })
  .meta({ id: "ResetStaffPasswordRequest" });

export const staffActivityEntryContract = z
  .object({
    id: z.uuid(),
    action: z.string(),
    entityType: z.string(),
    entityId: z.string().nullable(),
    details: z.record(z.string(), z.unknown()).nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: "StaffActivityEntry" });

export const staffActivityResponseContract = z.object({
  data: z.array(staffActivityEntryContract),
  meta: staffPaginationMetaContract,
});

export const staffSignInEntryContract = z
  .object({
    id: z.uuid(),
    device: z.string().nullable(),
    country: z.string().nullable(),
    createdAt: z.iso.datetime(),
    lastSeenAt: z.iso.datetime(),
    revokedAt: z.iso.datetime().nullable(),
    expiresAt: z.iso.datetime(),
  })
  .meta({ id: "StaffSignInEntry" });

export const staffSignInsResponseContract = z.object({
  data: z.array(staffSignInEntryContract),
  meta: staffPaginationMetaContract,
});

export type StaffStatusDto = z.infer<typeof staffStatusContract>;
export type StaffRoleSummaryDto = z.infer<typeof staffRoleSummaryContract>;
export type StaffMemberDto = z.infer<typeof staffMemberContract>;
export type StaffPaginationMetaDto = z.infer<typeof staffPaginationMetaContract>;
export type CreateStaffRequestDto = z.infer<typeof createStaffRequestContract>;
export type UpdateStaffRequestDto = z.infer<typeof updateStaffRequestContract>;
export type ResetStaffPasswordRequestDto = z.infer<typeof resetStaffPasswordRequestContract>;
export type StaffActivityEntryDto = z.infer<typeof staffActivityEntryContract>;
export type StaffSignInEntryDto = z.infer<typeof staffSignInEntryContract>;
