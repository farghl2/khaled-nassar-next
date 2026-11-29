import type { Permission } from "@/shared/vocabulary/permissions";
import type { StaffMember } from "../../domain/staff-member";

export type StaffRole = { id: string; key: string; nameAr: string; nameEn: string; permissions: readonly Permission[] };

export interface StaffRepository {
  findByEmail(email: string): Promise<StaffMember | null>;
  findById(id: string): Promise<StaffMember | null>;
  /** The member's role with its permission keys, read fresh on every request (role changes apply at once). */
  findRole(roleId: string): Promise<StaffRole | null>;
  findRoleByKey(key: string): Promise<StaffRole | null>;
  ownerExists(): Promise<boolean>;
  create(member: StaffMember, createdById: string | null): Promise<void>;
  save(member: StaffMember): Promise<void>;
  /** Marks active staff whose accessEndsAt < now as expired and returns their IDs. */
  expireAccessBefore(now: Date): Promise<string[]>;
}
