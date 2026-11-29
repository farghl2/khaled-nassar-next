import { beforeEach, describe, expect, it } from "vitest";
import { MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { PermissionDeniedError, ForbiddenError } from "@/server/platform/errors/application-errors";
import type { Actor } from "@/server/platform/permissions/actor";
import {
  EmailTakenError,
  OwnerProtectedError,
  RoleNotFoundError,
  StaffNotFoundError,
  StaffRemovedError,
  WeakPasswordError,
} from "../../domain/access-errors";
import { Session } from "../../domain/session";
import { CreateStaffMember } from "../create-staff-member.use-case";
import { GetStaffActivity } from "../get-staff-activity.use-case";
import { GetStaffMember } from "../get-staff-member.use-case";
import { GetStaffSignIns } from "../get-staff-sign-ins.use-case";
import { ListStaffRoles } from "../list-staff-roles.use-case";
import { ListStaff } from "../list-staff.use-case";
import { ReactivateStaffMember } from "../reactivate-staff-member.use-case";
import { RemoveStaffMember } from "../remove-staff-member.use-case";
import { ResetStaffPassword } from "../reset-staff-password.use-case";
import { ResetStaffTwoFactor } from "../reset-staff-two-factor.use-case";
import { SuspendStaffMember } from "../suspend-staff-member.use-case";
import { UpdateStaffMember } from "../update-staff-member.use-case";
import { FakePasswordHasher } from "./fakes/fake-password-hasher";
import { InMemoryBackupCodes } from "./fakes/in-memory-backup-codes";
import { InMemorySessionRepository } from "./fakes/in-memory-session-repository";
import { InMemoryStaffRepository } from "./fakes/in-memory-staff-repository";
import { NOW, OWNER_ROLE, WRITER_ROLE, staffMember } from "./fixtures";

function makeActor(overrides: Partial<Actor> = {}): Actor {
  return {
    id: "user-owner",
    name: "Khaled Nassar",
    email: "khaled@example.com",
    roleKey: "owner",
    roleName: { ar: "المالك", en: "Owner" },
    isOwner: true,
    permissions: new Set(["people", "publish"]),
    dashboardLanguage: "ar",
    ...overrides,
  };
}

describe("Staff management use cases", () => {
  let staff: InMemoryStaffRepository;
  let sessions: InMemorySessionRepository;
  let backupCodes: InMemoryBackupCodes;
  let hasher: FakePasswordHasher;
  let audit: RecordingAuditLog;
  let clock: MovableClock;
  let ids: SequentialIds;

  const ownerActor = makeActor();
  const managerActor = makeActor({
    id: "user-manager",
    email: "manager@example.com",
    roleKey: "manager",
    isOwner: false,
    permissions: new Set(["people"]),
  });
  const writerActor = makeActor({
    id: "user-writer",
    email: "writer@example.com",
    roleKey: "writer",
    isOwner: false,
    permissions: new Set(["draft", "editOwn"]),
  });

  beforeEach(() => {
    staff = new InMemoryStaffRepository();
    sessions = new InMemorySessionRepository();
    backupCodes = new InMemoryBackupCodes();
    hasher = new FakePasswordHasher();
    audit = new RecordingAuditLog();
    clock = new MovableClock(NOW);
    ids = new SequentialIds();

    staff.addRole(OWNER_ROLE).addRole(WRITER_ROLE);
    staff.add(
      staffMember({
        id: "user-owner",
        name: "Khaled Nassar",
        email: "khaled@example.com",
        roleId: OWNER_ROLE.id,
        createdAt: new Date("2026-11-01T10:00:00Z"),
      }),
    );
    staff.add(
      staffMember({
        id: "user-sara",
        name: "Sara",
        email: "sara@example.com",
        roleId: WRITER_ROLE.id,
        createdAt: new Date("2026-11-10T10:00:00Z"),
      }),
    );
  });

  describe("CreateStaffMember", () => {
    it("allows only the owner to create a staff member with lowercased email, hashed password, and audit entry", async () => {
      const useCase = new CreateStaffMember(staff, hasher, audit, ids, clock);

      await expect(
        useCase.execute(managerActor, {
          name: "Noura",
          email: "Noura@Example.com",
          password: "Strong-Password-99",
          roleId: WRITER_ROLE.id,
          mustChangePassword: true,
        }),
      ).rejects.toBeInstanceOf(ForbiddenError);

      const created = await useCase.execute(ownerActor, {
        name: "Noura",
        email: "Noura@Example.com",
        password: "Strong-Password-99",
        roleId: WRITER_ROLE.id,
        mustChangePassword: true,
      });

      expect(created.email).toBe("noura@example.com");
      expect(created.role.key).toBe("writer");
      expect(created.mustChangePassword).toBe(true);
      expect(created.twoFactorEnabled).toBe(false);

      const saved = await staff.findByEmail("noura@example.com");
      expect(saved?.props.passwordHash).toBe("hashed:Strong-Password-99");
      expect(audit.entries).toContainEqual(
        expect.objectContaining({ actorId: ownerActor.id, action: "staff_created", entityType: "app_user", entityId: created.id }),
      );
    });

    it("rejects duplicate emails regardless of case, weak passwords, unknown roles, and assigning the owner role", async () => {
      const useCase = new CreateStaffMember(staff, hasher, audit, ids, clock);

      await expect(
        useCase.execute(ownerActor, {
          name: "Sara 2",
          email: "SARA@example.com",
          password: "Strong-Password-99",
          roleId: WRITER_ROLE.id,
          mustChangePassword: true,
        }),
      ).rejects.toBeInstanceOf(EmailTakenError);

      await expect(
        useCase.execute(ownerActor, {
          name: "Ali",
          email: "ali@example.com",
          password: "short",
          roleId: WRITER_ROLE.id,
          mustChangePassword: true,
        }),
      ).rejects.toBeInstanceOf(WeakPasswordError);

      await expect(
        useCase.execute(ownerActor, {
          name: "Ali",
          email: "ali@example.com",
          password: "Strong-Password-99",
          roleId: "missing-role",
          mustChangePassword: true,
        }),
      ).rejects.toBeInstanceOf(RoleNotFoundError);

      await expect(
        useCase.execute(ownerActor, {
          name: "Ali",
          email: "ali@example.com",
          password: "Strong-Password-99",
          roleId: OWNER_ROLE.id,
          mustChangePassword: true,
        }),
      ).rejects.toBeInstanceOf(OwnerProtectedError);
    });
  });

  describe("ListStaff, ListStaffRoles, and GetStaffMember", () => {
    it("lists staff with filters and requires people permission", async () => {
      const list = new ListStaff(staff);
      const listRoles = new ListStaffRoles(staff);
      const get = new GetStaffMember(staff);

      await expect(list.execute(writerActor, { page: 1 })).rejects.toBeInstanceOf(PermissionDeniedError);
      await expect(listRoles.execute(writerActor)).rejects.toBeInstanceOf(PermissionDeniedError);
      await expect(get.execute(writerActor, "user-sara")).rejects.toBeInstanceOf(PermissionDeniedError);

      const all = await list.execute(managerActor, { page: 1 });
      expect(all.items).toHaveLength(2);
      expect(all.meta.total).toBe(2);

      const filtered = await list.execute(managerActor, { q: "sara", page: 1 });
      expect(filtered.items).toHaveLength(1);
      expect(filtered.items[0]?.id).toBe("user-sara");

      const roles = await listRoles.execute(managerActor);
      expect(roles.map((r) => r.key)).toEqual(["writer"]);

      const sara = await get.execute(managerActor, "user-sara");
      expect(sara.email).toBe("sara@example.com");

      await expect(get.execute(managerActor, "missing")).rejects.toBeInstanceOf(StaffNotFoundError);
    });
  });

  describe("UpdateStaffMember", () => {
    it("updates name, role, and accessEndsAt, reactivates expired accounts on new end date, and protects owner", async () => {
      const editorRole = { id: "role-editor", key: "editor", nameAr: "محرر", nameEn: "Editor", permissions: ["publish" as const] };
      staff.addRole(editorRole);
      const expired = staffMember({
        id: "user-expired",
        email: "expired@example.com",
        status: "expired",
        accessEndsAt: new Date("2026-11-20T00:00:00Z"),
      });
      staff.add(expired);

      const useCase = new UpdateStaffMember(staff, audit, clock);

      await expect(useCase.execute(ownerActor, "user-owner", { roleId: WRITER_ROLE.id })).rejects.toBeInstanceOf(OwnerProtectedError);
      await expect(useCase.execute(ownerActor, "user-sara", { roleId: OWNER_ROLE.id })).rejects.toBeInstanceOf(OwnerProtectedError);

      const futureEnd = new Date("2026-12-31T00:00:00Z");
      const updated = await useCase.execute(managerActor, "user-expired", {
        name: "Expired No More",
        roleId: editorRole.id,
        accessEndsAt: futureEnd,
      });

      expect(updated.name).toBe("Expired No More");
      expect(updated.role.key).toBe("editor");
      expect(updated.status).toBe("active");
      expect(audit.entries).toContainEqual(
        expect.objectContaining({ actorId: managerActor.id, action: "staff_updated", entityId: "user-expired" }),
      );
    });
  });

  describe("ResetStaffPassword and ResetStaffTwoFactor", () => {
    it("owner resets password, sets mustChangePassword, and revokes all sessions", async () => {
      const session = Session.startPartial({ id: "s1", userId: "user-sara", tokenHash: "h1", device: "Chrome", country: "KW" }, NOW);
      await sessions.create(session);

      const useCase = new ResetStaffPassword(staff, sessions, hasher, audit, clock);

      await expect(useCase.execute(managerActor, "user-sara", "Strong-New-Pass-1")).rejects.toBeInstanceOf(ForbiddenError);
      await expect(useCase.execute(ownerActor, "user-sara", "short")).rejects.toBeInstanceOf(WeakPasswordError);

      await useCase.execute(ownerActor, "user-sara", "Strong-New-Pass-1");

      const updated = await staff.findById("user-sara");
      expect(updated?.props.mustChangePassword).toBe(true);
      expect(updated?.props.passwordHash).toBe("hashed:Strong-New-Pass-1");
      expect((await sessions.findById("s1"))?.props.revokedAt).toEqual(NOW);
      expect(audit.entries).toContainEqual(
        expect.objectContaining({ actorId: ownerActor.id, action: "staff_password_reset", entityId: "user-sara" }),
      );
    });

    it("resets two-factor, deletes backup codes, revokes sessions, and protects owner", async () => {
      const session = Session.startPartial({ id: "s1", userId: "user-sara", tokenHash: "h1", device: "Chrome", country: "KW" }, NOW);
      await sessions.create(session);
      await backupCodes.replaceForUser("user-sara", ["c1", "c2"]);

      const useCase = new ResetStaffTwoFactor(staff, sessions, backupCodes, audit, clock);

      await expect(useCase.execute(managerActor, "user-owner")).rejects.toBeInstanceOf(OwnerProtectedError);

      await useCase.execute(managerActor, "user-sara");

      const updated = await staff.findById("user-sara");
      expect(updated?.props.twoFactorEnabled).toBe(false);
      expect(updated?.props.twoFactorSecret).toBeNull();
      expect(backupCodes.codes.get("user-sara")).toEqual([]);
      expect((await sessions.findById("s1"))?.props.revokedAt).toEqual(NOW);
    });
  });

  describe("SuspendStaffMember, ReactivateStaffMember, and RemoveStaffMember", () => {
    it("suspends and revokes sessions, reactivates suspended, and removes permanently", async () => {
      const session = Session.startPartial({ id: "s1", userId: "user-sara", tokenHash: "h1", device: "Chrome", country: "KW" }, NOW);
      await sessions.create(session);

      const suspend = new SuspendStaffMember(staff, sessions, audit, clock);
      const reactivate = new ReactivateStaffMember(staff, audit);
      const remove = new RemoveStaffMember(staff, sessions, audit, clock);

      await expect(suspend.execute(managerActor, "user-owner")).rejects.toBeInstanceOf(OwnerProtectedError);
      await expect(remove.execute(managerActor, "user-owner")).rejects.toBeInstanceOf(OwnerProtectedError);

      const suspended = await suspend.execute(managerActor, "user-sara");
      expect(suspended.status).toBe("suspended");
      expect((await sessions.findById("s1"))?.props.revokedAt).toEqual(NOW);

      const reactivated = await reactivate.execute(managerActor, "user-sara");
      expect(reactivated.status).toBe("active");

      await remove.execute(managerActor, "user-sara");
      const removed = await staff.findById("user-sara");
      expect(removed?.props.status).toBe("suspended");
      expect(removed?.props.removedAt).toEqual(NOW);

      await expect(reactivate.execute(managerActor, "user-sara")).rejects.toBeInstanceOf(StaffRemovedError);
    });
  });

  describe("GetStaffActivity and GetStaffSignIns", () => {
    it("returns paged activity and sign-in history for a staff member", async () => {
      staff.addActivity("user-sara", {
        id: "act-1",
        action: "sign_in",
        entityType: "app_user",
        entityId: "user-sara",
        details: { country: "KW" },
        createdAt: NOW,
      });
      const session = Session.startPartial({ id: "s1", userId: "user-sara", tokenHash: "h1", device: "Chrome on macOS", country: "KW" }, NOW);
      await sessions.create(session);

      const getActivity = new GetStaffActivity(staff);
      const getSignIns = new GetStaffSignIns(staff, sessions);

      const activity = await getActivity.execute(managerActor, "user-sara", 1);
      expect(activity.items).toHaveLength(1);
      expect(activity.items[0]?.action).toBe("sign_in");

      const signIns = await getSignIns.execute(managerActor, "user-sara", 1);
      expect(signIns.items).toHaveLength(1);
      expect(signIns.items[0]?.device).toBe("Chrome on macOS");

      await expect(getActivity.execute(managerActor, "missing-id", 1)).rejects.toBeInstanceOf(StaffNotFoundError);
      await expect(getSignIns.execute(managerActor, "missing-id", 1)).rejects.toBeInstanceOf(StaffNotFoundError);
      await expect(new GetStaffMember(staff).execute(managerActor, "missing-id")).rejects.toBeInstanceOf(StaffNotFoundError);
      await expect(new ResetStaffPassword(staff, sessions, hasher, audit, clock).execute(ownerActor, "missing-id", { password: "ValidPassword123!" })).rejects.toBeInstanceOf(StaffNotFoundError);
      await expect(new ResetStaffTwoFactor(staff, sessions, backupCodes, audit, clock).execute(managerActor, "missing-id")).rejects.toBeInstanceOf(StaffNotFoundError);
      await expect(new SuspendStaffMember(staff, sessions, audit, clock).execute(managerActor, "missing-id")).rejects.toBeInstanceOf(StaffNotFoundError);
      await expect(new ReactivateStaffMember(staff, audit).execute(managerActor, "missing-id")).rejects.toBeInstanceOf(StaffNotFoundError);
      await expect(new RemoveStaffMember(staff, sessions, audit, clock).execute(managerActor, "missing-id")).rejects.toBeInstanceOf(StaffNotFoundError);
    });
  });
});
