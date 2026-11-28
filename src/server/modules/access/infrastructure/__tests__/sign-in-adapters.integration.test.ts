import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { SyncPermissionCatalog } from "../../application/sync-permission-catalog.use-case";
import { Session } from "../../domain/session";
import { StaffMember } from "../../domain/staff-member";
import { Argon2PasswordHasher } from "../argon2-password-hasher";
import { NodeTokenGenerator } from "../node-token-generator";
import { PrismaAccessCatalog } from "../prisma-access-catalog";
import { PrismaSessionRepository } from "../prisma-session-repository";
import { PrismaStaffRepository } from "../prisma-staff-repository";

/** Needs PostgreSQL with migrations applied. Each test uses its own new email, so runs don't collide. */
describe("sign-in adapters (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const staff = new PrismaStaffRepository(prisma);
  const sessions = new PrismaSessionRepository(prisma);
  let writerRoleId = "";

  beforeAll(async () => {
    await new SyncPermissionCatalog(new PrismaAccessCatalog(prisma, ids)).execute();
    writerRoleId = (await staff.findRoleByKey("writer"))!.id;
  });
  afterAll(() => prisma.$disconnect());

  const newMember = () => {
    const id = ids.newId();
    return new StaffMember({
      id, name: "Test writer", email: `writer-${id}@example.com`, passwordHash: "x", roleId: writerRoleId, status: "active",
      mustChangePassword: true, twoFactorEnabled: false, twoFactorSecret: null, twoFactorPendingSecret: null, twoFactorLastStep: null, accessEndsAt: null, lastSignInAt: null, dashboardLanguage: "ar",
      failedSignInCount: 0, lockedUntil: null, lockCount: 0, removedAt: null,
    });
  };

  it("finds a member by email whatever its case, and saves sign-in counters", async () => {
    const member = newMember();
    await staff.create(member, null);

    const found = await staff.findByEmail(member.props.email.toUpperCase());
    expect(found?.id).toBe(member.id);

    found!.recordFailedSignIn(new Date());
    await staff.save(found!);
    expect((await staff.findById(member.id))?.props.failedSignInCount).toBe(1);
  });

  it("refuses a second account with the same email in another case", async () => {
    const member = newMember();
    await staff.create(member, null);
    const twin = new StaffMember({ ...newMember().props, email: member.props.email.toUpperCase() });
    await expect(staff.create(twin, null)).rejects.toThrow();
  });

  it("reads a role with its permission keys", async () => {
    const role = await staff.findRole(writerRoleId);
    expect(role?.key).toBe("writer");
    expect(role?.permissions.length).toBeGreaterThan(0);
  });

  it("stores a session by token hash and saves its changes", async () => {
    const member = newMember();
    await staff.create(member, null);
    const tokens = new NodeTokenGenerator();
    const token = tokens.newToken();
    const now = new Date();
    await sessions.create(Session.startPartial({ id: ids.newId(), userId: member.id, tokenHash: tokens.hash(token), device: "Safari on iPhone", country: "KW" }, now));

    const found = await sessions.findByTokenHash(tokens.hash(token));
    found!.upgradeToFull(now);
    await sessions.save(found!);

    expect((await sessions.findByTokenHash(tokens.hash(token)))?.props.level).toBe("full");
  });

  it("hashes with Argon2id and checks the password", async () => {
    const hasher = new Argon2PasswordHasher();
    const hash = await hasher.hash("Correct-Horse-9");
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(await hasher.verify(hash, "Correct-Horse-9")).toBe(true);
    expect(await hasher.verify(hash, "wrong")).toBe(false);
    expect(await hasher.verify("not-a-hash", "wrong")).toBe(false);
  });

  it("makes long random tokens and a stable SHA-256 hash", () => {
    const tokens = new NodeTokenGenerator();
    expect(tokens.newToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(tokens.newToken()).not.toBe(tokens.newToken());
    expect(tokens.hash("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
