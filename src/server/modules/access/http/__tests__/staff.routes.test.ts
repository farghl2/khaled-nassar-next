import { describe, expect, it } from "vitest";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import { MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { CreateStaffMember } from "../../application/create-staff-member.use-case";
import { GetStaffActivity } from "../../application/get-staff-activity.use-case";
import { GetStaffMember } from "../../application/get-staff-member.use-case";
import { GetStaffSignIns } from "../../application/get-staff-sign-ins.use-case";
import { ListStaff } from "../../application/list-staff.use-case";
import { ReactivateStaffMember } from "../../application/reactivate-staff-member.use-case";
import { RemoveStaffMember } from "../../application/remove-staff-member.use-case";
import { ResetStaffPassword } from "../../application/reset-staff-password.use-case";
import { ResetStaffTwoFactor } from "../../application/reset-staff-two-factor.use-case";
import { SuspendStaffMember } from "../../application/suspend-staff-member.use-case";
import { UpdateStaffMember } from "../../application/update-staff-member.use-case";
import { FakePasswordHasher } from "../../application/__tests__/fakes/fake-password-hasher";
import { InMemoryBackupCodes } from "../../application/__tests__/fakes/in-memory-backup-codes";
import { InMemorySessionRepository } from "../../application/__tests__/fakes/in-memory-session-repository";
import { InMemoryStaffRepository } from "../../application/__tests__/fakes/in-memory-staff-repository";
import { NOW, staffMember } from "../../application/__tests__/fixtures";
import {
  createCreateStaffHandler,
  createGetStaffActivityHandler,
  createGetStaffHandler,
  createGetStaffSignInsHandler,
  createListStaffHandler,
  createReactivateStaffHandler,
  createRemoveStaffHandler,
  createResetStaffPasswordHandler,
  createResetStaffTwoFactorHandler,
  createSuspendStaffHandler,
  createUpdateStaffHandler,
} from "../staff.routes";

const SITE = "http://localhost:3000";
const OWNER_ID = "01950000-0000-7000-8000-000000000001";
const SARA_ID = "01950000-0000-7000-8000-000000000002";
const OWNER_ROLE_ID = "01950000-0000-7000-8000-000000000010";
const WRITER_ROLE_ID = "01950000-0000-7000-8000-000000000011";

function buildRoutes(actor: Actor | null) {
  const staff = new InMemoryStaffRepository()
    .addRole({ id: OWNER_ROLE_ID, key: "owner", nameAr: "المالك", nameEn: "Owner", permissions: ["people"] })
    .addRole({ id: WRITER_ROLE_ID, key: "writer", nameAr: "كاتب", nameEn: "Writer", permissions: ["draft"] })
    .add(staffMember({ id: OWNER_ID, name: "Khaled", email: "khaled@example.com", roleId: OWNER_ROLE_ID }))
    .add(staffMember({ id: SARA_ID, name: "Sara", email: "sara@example.com", roleId: WRITER_ROLE_ID }));

  const sessions = new InMemorySessionRepository();
  const backupCodes = new InMemoryBackupCodes();
  const hasher = new FakePasswordHasher();
  const audit = new RecordingAuditLog();
  const clock = new MovableClock(NOW);
  const ids = new SequentialIds();

  const resolver: ActorResolver = {
    resolve: async () => {
      if (!actor) throw new UnauthenticatedError();
      return actor;
    },
  };
  const getActor = () => resolver;

  return {
    list: createListStaffHandler(getActor, () => new ListStaff(staff)),
    create: createCreateStaffHandler(getActor, () => new CreateStaffMember(staff, hasher, audit, ids, clock)),
    get: createGetStaffHandler(getActor, () => new GetStaffMember(staff)),
    update: createUpdateStaffHandler(getActor, () => new UpdateStaffMember(staff, audit, clock)),
    resetPassword: createResetStaffPasswordHandler(getActor, () => new ResetStaffPassword(staff, sessions, hasher, audit, clock)),
    resetTwoFactor: createResetStaffTwoFactorHandler(
      getActor,
      () => new ResetStaffTwoFactor(staff, sessions, backupCodes, audit, clock),
    ),
    suspend: createSuspendStaffHandler(getActor, () => new SuspendStaffMember(staff, sessions, audit, clock)),
    reactivate: createReactivateStaffHandler(getActor, () => new ReactivateStaffMember(staff, audit)),
    remove: createRemoveStaffHandler(getActor, () => new RemoveStaffMember(staff, sessions, audit, clock)),
    activity: createGetStaffActivityHandler(getActor, () => new GetStaffActivity(staff)),
    signIns: createGetStaffSignInsHandler(getActor, () => new GetStaffSignIns(staff, sessions)),
  };
}

const ownerActor: Actor = {
  id: OWNER_ID,
  name: "Khaled",
  email: "khaled@example.com",
  roleKey: "owner",
  roleName: { ar: "المالك", en: "Owner" },
  isOwner: true,
  permissions: new Set(["people"]),
  dashboardLanguage: "ar",
};

const writerActor: Actor = {
  ...ownerActor,
  id: SARA_ID,
  roleKey: "writer",
  isOwner: false,
  permissions: new Set(["draft"]),
};

describe("Staff routes", () => {
  it("rejects unauthenticated requests with 401 and missing permission with 403", async () => {
    const unauth = buildRoutes(null);
    const res401 = await unauth.list(new Request(`${SITE}/api/staff`));
    expect(res401.status).toBe(401);

    const noPerm = buildRoutes(writerActor);
    const res403 = await noPerm.list(new Request(`${SITE}/api/staff`));
    expect(res403.status).toBe(403);
  });

  it("POST /api/staff validates input (422), enforces Origin (403), creates staff (201), and never exposes passwordHash", async () => {
    const routes = buildRoutes(ownerActor);

    const badOrigin = await routes.create(
      new Request(`${SITE}/api/staff`, {
        method: "POST",
        headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }),
    );
    expect(badOrigin.status).toBe(403);

    const invalid = await routes.create(
      new Request(`${SITE}/api/staff`, {
        method: "POST",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ name: "", email: "bad", password: "123", roleId: "not-uuid" }),
      }),
    );
    expect(invalid.status).toBe(422);

    const created = await routes.create(
      new Request(`${SITE}/api/staff`, {
        method: "POST",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Noura",
          email: "noura@example.com",
          password: "Strong-Password-99",
          roleId: WRITER_ROLE_ID,
        }),
      }),
    );
    expect(created.status).toBe(201);
    const body = (await created.json()) as { data: Record<string, unknown> };
    expect(body.data.email).toBe("noura@example.com");
    expect(body.data).not.toHaveProperty("passwordHash");
    expect(body.data).not.toHaveProperty("twoFactorSecret");
  });

  it("handles GET, PATCH, reset-password, reset-two-factor, suspend, reactivate, DELETE, activity, and sign-ins", async () => {
    const routes = buildRoutes(ownerActor);
    const ctx = { params: Promise.resolve({ id: SARA_ID }) };

    const listRes = await routes.list(new Request(`${SITE}/api/staff?q=sara`));
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { data: unknown[]; meta: { total: number } };
    expect(listBody.data).toHaveLength(1);
    expect(listBody.meta.total).toBe(1);

    const getRes = await routes.get(new Request(`${SITE}/api/staff/${SARA_ID}`), ctx);
    expect(getRes.status).toBe(200);

    const patchRes = await routes.update(
      new Request(`${SITE}/api/staff/${SARA_ID}`, {
        method: "PATCH",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Sara Updated" }),
      }),
      ctx,
    );
    expect(patchRes.status).toBe(200);

    const resetPwRes = await routes.resetPassword(
      new Request(`${SITE}/api/staff/${SARA_ID}/reset-password`, {
        method: "POST",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ password: "Strong-Password-99" }),
      }),
      ctx,
    );
    expect(resetPwRes.status).toBe(204);

    const reset2faRes = await routes.resetTwoFactor(
      new Request(`${SITE}/api/staff/${SARA_ID}/reset-two-factor`, { method: "POST", headers: { Origin: SITE } }),
      ctx,
    );
    expect(reset2faRes.status).toBe(204);

    const suspendRes = await routes.suspend(
      new Request(`${SITE}/api/staff/${SARA_ID}/suspend`, { method: "POST", headers: { Origin: SITE } }),
      ctx,
    );
    expect(suspendRes.status).toBe(200);

    const reactivateRes = await routes.reactivate(
      new Request(`${SITE}/api/staff/${SARA_ID}/reactivate`, { method: "POST", headers: { Origin: SITE } }),
      ctx,
    );
    expect(reactivateRes.status).toBe(200);

    const actRes = await routes.activity(new Request(`${SITE}/api/staff/${SARA_ID}/activity`), ctx);
    expect(actRes.status).toBe(200);

    const signInsRes = await routes.signIns(new Request(`${SITE}/api/staff/${SARA_ID}/sign-ins`), ctx);
    expect(signInsRes.status).toBe(200);

    const delRes = await routes.remove(
      new Request(`${SITE}/api/staff/${SARA_ID}`, { method: "DELETE", headers: { Origin: SITE } }),
      ctx,
    );
    expect(delRes.status).toBe(204);
  });
});
