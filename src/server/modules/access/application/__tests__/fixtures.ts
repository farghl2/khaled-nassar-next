import { StaffMember, type StaffMemberProps } from "../../domain/staff-member";
import type { StaffRole } from "../ports/staff-repository.port";

export const NOW = new Date("2026-11-28T10:00:00Z");

export const WRITER_ROLE: StaffRole = { id: "role-writer", key: "writer", nameAr: "كاتب", nameEn: "Writer", permissions: ["draft", "editOwn", "media"] };
export const OWNER_ROLE: StaffRole = { id: "role-owner", key: "owner", nameAr: "سوبر أدمن", nameEn: "Super admin", permissions: ["people", "publish"] };

export function staffMember(overrides: Partial<StaffMemberProps> = {}): StaffMember {
  return new StaffMember({
    id: "user-sara",
    name: "Sara",
    email: "sara@example.com",
    passwordHash: "hashed:Correct-Horse-9",
    roleId: WRITER_ROLE.id,
    status: "active",
    mustChangePassword: false,
    twoFactorEnabled: true,
    twoFactorSecret: null,
    twoFactorPendingSecret: null,
    twoFactorLastStep: null,
    accessEndsAt: null,
    lastSignInAt: null,
    dashboardLanguage: "ar",
    failedSignInCount: 0,
    lockedUntil: null,
    lockCount: 0,
    removedAt: null,
    ...overrides,
  });
}

export const PHONE = { ipAddress: "203.0.113.7", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile Safari/604.1", country: "KW" };
