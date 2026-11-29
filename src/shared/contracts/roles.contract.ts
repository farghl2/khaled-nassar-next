import { z } from "zod";
import { ALL_PERMISSIONS, PERMISSIONS } from "@/shared/vocabulary/permissions";

const permissionEnum = z.enum(ALL_PERMISSIONS as [string, ...string[]]);
const permissionGroupEnum = z.enum(Object.keys(PERMISSIONS) as [string, ...string[]]);

/** One permission entry from the catalog (spec 01 §4, §5). */
export const permissionCatalogItemContract = z
  .object({
    key: permissionEnum,
    group: permissionGroupEnum,
    nameAr: z.string(),
    nameEn: z.string(),
    descriptionAr: z.string(),
    descriptionEn: z.string(),
    sensitive: z.boolean(),
    requires: z.array(permissionEnum),
    position: z.number().int().positive(),
  })
  .meta({ id: "PermissionCatalogItem" });

export const permissionGroupCatalogContract = z
  .object({
    group: permissionGroupEnum,
    permissions: z.array(permissionCatalogItemContract),
  })
  .meta({ id: "PermissionGroupCatalog" });

export const permissionsCatalogResponseContract = z.object({
  data: z.array(permissionGroupCatalogContract),
});

export const roleContract = z
  .object({
    id: z.uuid(),
    key: z.string(),
    nameAr: z.string(),
    nameEn: z.string(),
    descriptionAr: z.string().nullable(),
    descriptionEn: z.string().nullable(),
    isSystem: z.boolean(),
    isFixed: z.boolean(),
    memberCount: z.number().int().nonnegative(),
    permissions: z.array(permissionEnum),
  })
  .meta({ id: "Role" });

export const rolesListResponseContract = z.object({ data: z.array(roleContract) });
export const roleResponseContract = z.object({ data: roleContract });

export const createRoleRequestContract = z
  .object({
    copyFromRoleId: z.uuid().optional(),
    nameAr: z.string().trim().min(1).max(80),
    nameEn: z.string().trim().min(1).max(80),
    descriptionAr: z.string().trim().max(400).nullable().optional(),
    descriptionEn: z.string().trim().max(400).nullable().optional(),
    permissions: z.array(permissionEnum).default([]),
  })
  .meta({ id: "CreateRoleRequest" });

export const updateRoleRequestContract = z
  .object({
    nameAr: z.string().trim().min(1).max(80).optional(),
    nameEn: z.string().trim().min(1).max(80).optional(),
    descriptionAr: z.string().trim().max(400).nullable().optional(),
    descriptionEn: z.string().trim().max(400).nullable().optional(),
    permissions: z.array(permissionEnum).optional(),
  })
  .meta({ id: "UpdateRoleRequest" });

export type PermissionCatalogItemDto = z.infer<typeof permissionCatalogItemContract>;
export type PermissionGroupCatalogDto = z.infer<typeof permissionGroupCatalogContract>;
export type RoleDto = z.infer<typeof roleContract>;
export type CreateRoleRequestDto = z.infer<typeof createRoleRequestContract>;
export type UpdateRoleRequestDto = z.infer<typeof updateRoleRequestContract>;
