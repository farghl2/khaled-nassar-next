import type { Permission } from "@/shared/vocabulary/permissions";
import type { StaffMember, StaffStatus } from "../../domain/staff-member";

export type StaffRole = { id: string; key: string; nameAr: string; nameEn: string; permissions: readonly Permission[] };

export type StaffListFilter = {
  q?: string;
  status?: StaffStatus;
  roleId?: string;
  page: number;
  pageSize: number;
};

export type StaffActivityRecord = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: Record<string, unknown> | null;
  createdAt: Date;
};

export interface StaffRepository {
  findByEmail(email: string): Promise<StaffMember | null>;
  findById(id: string): Promise<StaffMember | null>;
  list(filter: StaffListFilter): Promise<{ items: StaffMember[]; total: number }>;
  /** The member's role with its permission keys, read fresh on every request (role changes apply at once). */
  findRole(roleId: string): Promise<StaffRole | null>;
  findRoleByKey(key: string): Promise<StaffRole | null>;
  listRoles(): Promise<StaffRole[]>;
  listActivity(userId: string, page: number, pageSize: number): Promise<{ items: StaffActivityRecord[]; total: number }>;
  ownerExists(): Promise<boolean>;
  create(member: StaffMember, createdById: string | null): Promise<void>;
  save(member: StaffMember): Promise<void>;
  /** Marks active staff whose accessEndsAt < now as expired and returns their IDs. */
  expireAccessBefore(now: Date): Promise<string[]>;
}
