import { describe, expect, it } from "vitest";
import type { AuditEntry, AuditLog } from "@/server/platform/audit/audit-log.port";
import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import type { Actor } from "@/server/platform/permissions/actor";
import { ALL_PERMISSIONS } from "@/shared/vocabulary/permissions";
import { OwnerProtectedError, RoleInUseError, RoleNotFoundError } from "../../domain/access-errors";
import { Role } from "../../domain/role";
import { CreateRole } from "../create-role.use-case";
import { DeleteRole } from "../delete-role.use-case";
import { GetRole } from "../get-role.use-case";
import { ListPermissions } from "../list-permissions.use-case";
import { ListRoles } from "../list-roles.use-case";
import { UpdateRole } from "../update-role.use-case";
import { staffMember } from "./fixtures";
import { InMemoryRoleRepository } from "./fakes/in-memory-role-repository";
import { InMemoryStaffRepository } from "./fakes/in-memory-staff-repository";

class RecordingAudit implements AuditLog {
  entries: AuditEntry[] = [];
  async record(entry: AuditEntry): Promise<void> {
    this.entries.push(entry);
  }
}

function makeActor(overrides: Partial<Actor> = {}): Actor {
  return {
    id: "user-owner",
    name: "Khaled",
    email: "khaled@example.com",
    roleKey: "owner",
    roleName: { ar: "سوبر أدمن", en: "Super admin" },
    isOwner: true,
    permissions: new Set(ALL_PERMISSIONS),
    dashboardLanguage: "ar",
    ...overrides,
  };
}

function setupWorld() {
  const staff = new InMemoryStaffRepository();
  const roles = new InMemoryRoleRepository(staff);
  const audit = new RecordingAudit();
  let seq = 0;
  const ids = { newId: () => `01950000-0000-7000-8000-00000000000${++seq}` };

  const ownerRole = new Role({
    id: "01950000-0000-7000-8000-000000000100",
    key: "owner",
    nameAr: "سوبر أدمن",
    nameEn: "Super admin",
    descriptionAr: "كل الصلاحيات",
    descriptionEn: "Everything",
    isSystem: true,
    isFixed: true,
    memberCount: 1,
    permissions: [...ALL_PERMISSIONS],
  });
  const writerRole = new Role({
    id: "01950000-0000-7000-8000-000000000101",
    key: "writer",
    nameAr: "كاتب",
    nameEn: "Writer",
    descriptionAr: "يكتب مسودات",
    descriptionEn: "Writes drafts",
    isSystem: true,
    isFixed: false,
    memberCount: 0,
    permissions: ["draft", "editOwn", "media"],
  });

  roles.add(ownerRole).add(writerRole);
  staff.add(staffMember({ id: "user-owner", roleId: ownerRole.id }));

  return {
    staff,
    roles,
    audit,
    ownerRole,
    writerRole,
    ownerActor: makeActor(),
    writerActor: makeActor({
      id: "user-writer",
      roleKey: "writer",
      isOwner: false,
      permissions: new Set(["draft", "editOwn", "media"]),
    }),
    listPermissions: new ListPermissions(),
    listRoles: new ListRoles(roles),
    getRole: new GetRole(roles),
    createRole: new CreateRole(roles, ids, audit),
    updateRole: new UpdateRole(roles, audit),
    deleteRole: new DeleteRole(roles, audit),
  };
}

describe("Role use cases", () => {
  it("denies access to actors without the people permission", async () => {
    const w = setupWorld();
    await expect(w.listPermissions.execute(w.writerActor)).rejects.toThrow(PermissionDeniedError);
    await expect(w.listRoles.execute(w.writerActor)).rejects.toThrow(PermissionDeniedError);
    await expect(w.getRole.execute(w.writerActor, w.writerRole.id)).rejects.toThrow(PermissionDeniedError);
    await expect(
      w.createRole.execute(w.writerActor, { nameAr: "دور", nameEn: "Role", permissions: [] }),
    ).rejects.toThrow(PermissionDeniedError);
    await expect(w.updateRole.execute(w.writerActor, w.writerRole.id, { nameEn: "X" })).rejects.toThrow(PermissionDeniedError);
    await expect(w.deleteRole.execute(w.writerActor, w.writerRole.id)).rejects.toThrow(PermissionDeniedError);
  });

  it("lists permissions grouped with requirements and sensitive flags", async () => {
    const w = setupWorld();
    const groups = await w.listPermissions.execute(w.ownerActor);
    expect(groups.length).toBeGreaterThanOrEqual(7);
    const content = groups.find((g) => g.group === "content");
    expect(content?.permissions.find((p) => p.key === "breaking")?.requires).toEqual(["publish"]);
    const people = groups.find((g) => g.group === "people");
    expect(people?.permissions.find((p) => p.key === "people")?.sensitive).toBe(true);
  });

  it("lists roles with member counts and gets a role by id", async () => {
    const w = setupWorld();
    const list = await w.listRoles.execute(w.ownerActor);
    expect(list).toHaveLength(2);
    expect(list.find((r) => r.key === "owner")?.memberCount).toBe(1);
    expect(list.find((r) => r.key === "writer")?.memberCount).toBe(0);

    const detail = await w.getRole.execute(w.ownerActor, w.writerRole.id);
    expect(detail.key).toBe("writer");

    await expect(w.getRole.execute(w.ownerActor, "01950000-0000-7000-8000-000000000999")).rejects.toThrow(RoleNotFoundError);
  });

  it("creates an empty role or copies from a non-owner role, expanding requirements and auditing", async () => {
    const w = setupWorld();

    const empty = await w.createRole.execute(w.ownerActor, {
      nameAr: "ناشر عاجل",
      nameEn: "Breaking Desk",
      descriptionAr: "ينشر الأخبار العاجلة",
      descriptionEn: "Publishes breaking news",
      permissions: ["breaking"],
    });
    expect(empty.key).toBe("role-breaking-desk");
    expect(new Set(empty.permissions)).toEqual(new Set(["breaking", "publish", "editOwn", "draft"]));

    const copied = await w.createRole.execute(w.ownerActor, {
      copyFromRoleId: w.writerRole.id,
      nameAr: "كاتب متقدم",
      nameEn: "Senior Writer",
      permissions: [],
    });
    expect(copied.key).toBe("role-senior-writer");
    expect(new Set(copied.permissions)).toEqual(new Set(["draft", "editOwn", "media"]));

    await expect(
      w.createRole.execute(w.ownerActor, {
        copyFromRoleId: "01950000-0000-7000-8000-000000000999",
        nameAr: "غير موجود",
        nameEn: "Missing Source",
        permissions: [],
      }),
    ).rejects.toThrow(RoleNotFoundError);
    await expect(w.deleteRole.execute(w.ownerActor, "01950000-0000-7000-8000-000000000999")).rejects.toThrow(RoleNotFoundError);

    await expect(
      w.createRole.execute(w.ownerActor, {
        copyFromRoleId: w.ownerRole.id,
        nameAr: "نسخة",
        nameEn: "Copy",
        permissions: [],
      }),
    ).rejects.toThrow(OwnerProtectedError);

    expect(w.audit.entries.map((e) => e.action)).toEqual(["role_created", "role_created"]);
  });

  it("updates a ready-made role, expands/cascades permissions, records diff audit, and protects owner", async () => {
    const w = setupWorld();

    const updated = await w.updateRole.execute(w.ownerActor, w.writerRole.id, {
      nameEn: "Staff Writer",
      permissions: ["draft", "editOwn", "breaking"],
    });
    expect(updated.nameEn).toBe("Staff Writer");
    expect(new Set(updated.permissions)).toEqual(new Set(["draft", "editOwn", "publish", "breaking"]));

    const cascaded = await w.updateRole.execute(w.ownerActor, w.writerRole.id, {
      permissions: ["draft", "publish", "breaking"],
    });
    expect(new Set(cascaded.permissions)).toEqual(new Set(["draft"]));

    await expect(w.updateRole.execute(w.ownerActor, w.ownerRole.id, { nameEn: "Hacked" })).rejects.toThrow(OwnerProtectedError);

    expect(w.audit.entries).toHaveLength(2);
    expect(w.audit.entries[0]?.action).toBe("role_updated");
    expect(w.audit.entries[1]?.details).toMatchObject({
      removedPermissions: expect.arrayContaining(["editOwn", "publish", "breaking"]),
    });
  });

  it("deletes an unused role, refuses when in use, and protects owner", async () => {
    const w = setupWorld();
    await expect(w.deleteRole.execute(w.ownerActor, w.ownerRole.id)).rejects.toThrow(OwnerProtectedError);

    w.staff.add(staffMember({ id: "user-sara", email: "sara@example.com", roleId: w.writerRole.id }));
    await expect(w.deleteRole.execute(w.ownerActor, w.writerRole.id)).rejects.toThrow(RoleInUseError);

    w.staff.members.delete("user-sara");
    await w.deleteRole.execute(w.ownerActor, w.writerRole.id);
    expect(await w.roles.findById(w.writerRole.id)).toBeNull();
    expect(w.audit.entries.at(-1)?.action).toBe("role_deleted");
  });
});
