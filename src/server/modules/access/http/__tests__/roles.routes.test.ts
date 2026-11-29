import { describe, expect, it } from "vitest";
import type { AuditEntry, AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { ALL_PERMISSIONS } from "@/shared/vocabulary/permissions";
import { CreateRole } from "../../application/create-role.use-case";
import { DeleteRole } from "../../application/delete-role.use-case";
import { GetRole } from "../../application/get-role.use-case";
import { ListPermissions } from "../../application/list-permissions.use-case";
import { ListRoles } from "../../application/list-roles.use-case";
import { UpdateRole } from "../../application/update-role.use-case";
import { InMemoryRoleRepository } from "../../application/__tests__/fakes/in-memory-role-repository";
import { InMemoryStaffRepository } from "../../application/__tests__/fakes/in-memory-staff-repository";
import { staffMember } from "../../application/__tests__/fixtures";
import { Role } from "../../domain/role";
import {
  createCreateRoleHandler,
  createDeleteRoleHandler,
  createGetRoleHandler,
  createListPermissionsHandler,
  createListRolesHandler,
  createUpdateRoleHandler,
} from "../roles.routes";

const SITE = "http://localhost:3000";
const OWNER_ROLE_ID = "01950000-0000-7000-8000-000000000100";
const WRITER_ROLE_ID = "01950000-0000-7000-8000-000000000101";

class RecordingAudit implements AuditLog {
  entries: AuditEntry[] = [];
  async record(entry: AuditEntry): Promise<void> {
    this.entries.push(entry);
  }
}

function buildRoutes() {
  const staff = new InMemoryStaffRepository();
  const roles = new InMemoryRoleRepository(staff);
  const audit = new RecordingAudit();
  let seq = 0;
  const ids = { newId: () => `01950000-0000-7000-8000-00000000020${++seq}` };

  roles
    .add(
      new Role({
        id: OWNER_ROLE_ID,
        key: "owner",
        nameAr: "سوبر أدمن",
        nameEn: "Super admin",
        descriptionAr: null,
        descriptionEn: null,
        isSystem: true,
        isFixed: true,
        memberCount: 1,
        permissions: [...ALL_PERMISSIONS],
      }),
    )
    .add(
      new Role({
        id: WRITER_ROLE_ID,
        key: "writer",
        nameAr: "كاتب",
        nameEn: "Writer",
        descriptionAr: null,
        descriptionEn: null,
        isSystem: true,
        isFixed: false,
        memberCount: 0,
        permissions: ["draft", "editOwn", "media"],
      }),
    );

  const resolveActor: ActorResolver = {
    async resolve(request: Request) {
      const header = request.headers.get("x-test-actor");
      if (header === "writer") {
        return {
          id: "user-writer",
          name: "Sara",
          email: "sara@example.com",
          roleKey: "writer",
          roleName: { ar: "كاتب", en: "Writer" },
          isOwner: false,
          permissions: new Set(["draft", "editOwn", "media"]),
          dashboardLanguage: "ar",
        };
      }
      return {
        id: "user-owner",
        name: "Khaled",
        email: "khaled@example.com",
        roleKey: "owner",
        roleName: { ar: "سوبر أدمن", en: "Super admin" },
        isOwner: true,
        permissions: new Set(ALL_PERMISSIONS),
        dashboardLanguage: "ar",
      };
    },
  };

  return {
    staff,
    listPermissions: createListPermissionsHandler(() => new ListPermissions(), () => resolveActor),
    listRoles: createListRolesHandler(() => new ListRoles(roles), () => resolveActor),
    getRole: createGetRoleHandler(() => new GetRole(roles), () => resolveActor),
    createRole: createCreateRoleHandler(() => new CreateRole(roles, ids, audit), () => resolveActor),
    updateRole: createUpdateRoleHandler(() => new UpdateRole(roles, audit), () => resolveActor),
    deleteRole: createDeleteRoleHandler(() => new DeleteRole(roles, audit), () => resolveActor),
  };
}

describe("Roles routes", () => {
  it("returns 403 when actor lacks people permission", async () => {
    const r = buildRoutes();
    const res = await r.listRoles(new Request(`${SITE}/api/roles`, { headers: { "x-test-actor": "writer" } }));
    expect(res.status).toBe(403);
  });

  it("GET /api/permissions returns grouped permissions", async () => {
    const r = buildRoutes();
    const res = await r.listPermissions(new Request(`${SITE}/api/permissions`));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: Array<{ group: string }> };
    expect(body.data.length).toBeGreaterThanOrEqual(7);
  });

  it("GET /api/roles and POST /api/roles validate input, enforce Origin, and create roles", async () => {
    const r = buildRoutes();

    const badOrigin = await r.createRole(
      new Request(`${SITE}/api/roles`, {
        method: "POST",
        headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
        body: JSON.stringify({ nameAr: "دور", nameEn: "Role", permissions: [] }),
      }),
    );
    expect(badOrigin.status).toBe(403);

    const invalid = await r.createRole(
      new Request(`${SITE}/api/roles`, {
        method: "POST",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ nameAr: "", nameEn: "" }),
      }),
    );
    expect(invalid.status).toBe(422);

    const created = await r.createRole(
      new Request(`${SITE}/api/roles`, {
        method: "POST",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ nameAr: "عاجل", nameEn: "Breaking Desk", permissions: ["breaking"] }),
      }),
    );
    expect(created.status).toBe(201);
    const createdBody = (await created.json()) as { data: { key: string; permissions: string[] } };
    expect(createdBody.data.key).toBe("role-breaking-desk");
    expect(new Set(createdBody.data.permissions)).toEqual(new Set(["breaking", "publish", "editOwn", "draft"]));

    const listRes = await r.listRoles(new Request(`${SITE}/api/roles`));
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { data: Array<{ key: string }> };
    expect(listBody.data).toHaveLength(3);
  });

  it("GET / PATCH / DELETE /api/roles/[id] handle success and 409 conflict cases", async () => {
    const r = buildRoutes();

    const detail = await r.getRole(new Request(`${SITE}/api/roles/${WRITER_ROLE_ID}`), {
      params: Promise.resolve({ id: WRITER_ROLE_ID }),
    });
    expect(detail.status).toBe(200);

    const ownerPatch = await r.updateRole(
      new Request(`${SITE}/api/roles/${OWNER_ROLE_ID}`, {
        method: "PATCH",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ nameEn: "Nope" }),
      }),
      { params: Promise.resolve({ id: OWNER_ROLE_ID }) },
    );
    expect(ownerPatch.status).toBe(409);

    const updated = await r.updateRole(
      new Request(`${SITE}/api/roles/${WRITER_ROLE_ID}`, {
        method: "PATCH",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ nameEn: "Staff Writer", permissions: ["draft", "editOwn"] }),
      }),
      { params: Promise.resolve({ id: WRITER_ROLE_ID }) },
    );
    expect(updated.status).toBe(200);

    r.staff.add(staffMember({ id: "user-1", roleId: WRITER_ROLE_ID }));
    const inUseDelete = await r.deleteRole(
      new Request(`${SITE}/api/roles/${WRITER_ROLE_ID}`, { method: "DELETE", headers: { Origin: SITE } }),
      { params: Promise.resolve({ id: WRITER_ROLE_ID }) },
    );
    expect(inUseDelete.status).toBe(409);

    r.staff.members.delete("user-1");
    const deleted = await r.deleteRole(
      new Request(`${SITE}/api/roles/${WRITER_ROLE_ID}`, { method: "DELETE", headers: { Origin: SITE } }),
      { params: Promise.resolve({ id: WRITER_ROLE_ID }) },
    );
    expect(deleted.status).toBe(204);
  });
});
