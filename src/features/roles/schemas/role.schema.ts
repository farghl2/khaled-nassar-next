import { z } from "zod";
import { createRoleRequestContract, updateRoleRequestContract } from "@/shared/contracts/roles.contract";

export const createRoleFormSchema = createRoleRequestContract.extend({
  permissions: z.array(z.string()),
});
export const updateRoleFormSchema = updateRoleRequestContract.extend({
  nameAr: z.string().trim().min(1).max(80),
  nameEn: z.string().trim().min(1).max(80),
});

export type CreateRoleFormValues = z.infer<typeof createRoleFormSchema>;
export type UpdateRoleFormValues = z.infer<typeof updateRoleFormSchema>;
