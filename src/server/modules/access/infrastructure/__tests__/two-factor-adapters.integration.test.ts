import "dotenv/config";
import { randomBytes } from "node:crypto";
import { generate } from "otplib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { SyncPermissionCatalog } from "../../application/sync-permission-catalog.use-case";
import { Session } from "../../domain/session";
import { StaffMember } from "../../domain/staff-member";
import { AesGcmSecretBox } from "@/server/platform/crypto/aes-gcm-secret-box";
import { deriveAuthKey } from "@/server/platform/crypto/derive-key";
import { HmacKeyedHasher } from "../hmac-keyed-hasher";
import { OtplibTotpService } from "../otplib-totp-service";
import { PrismaAccessCatalog } from "../prisma-access-catalog";
import { PrismaBackupCodeRepository } from "../prisma-backup-code-repository";
import { PrismaSessionRepository } from "../prisma-session-repository";
import { PrismaStaffRepository } from "../prisma-staff-repository";

const masterKey = randomBytes(32).toString("base64");

describe("2FA crypto adapters", () => {
  it("encrypts and decrypts a secret, differently each time", () => {
    const box = new AesGcmSecretBox(deriveAuthKey(masterKey, "totp-secret-encryption"));
    const a = box.seal("JBSWY3DPEHPK3PXP");
    const b = box.seal("JBSWY3DPEHPK3PXP");
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(false);
    expect(box.open(a)).toBe("JBSWY3DPEHPK3PXP");
  });

  it("refuses a tampered secret", () => {
    const box = new AesGcmSecretBox(deriveAuthKey(masterKey, "totp-secret-encryption"));
    const sealed = box.seal("JBSWY3DPEHPK3PXP");
    sealed[sealed.length - 1]! ^= 1;
    expect(() => box.open(sealed)).toThrow();
  });

  it("refuses a missing or short master key", () => {
    expect(() => deriveAuthKey(undefined, "backup-code-hashing")).toThrow(/not set/);
    expect(() => deriveAuthKey(Buffer.alloc(16).toString("base64"), "backup-code-hashing")).toThrow(/32 bytes/);
  });

  it("derives different keys for encryption and hashing", () => {
    expect(deriveAuthKey(masterKey, "totp-secret-encryption").equals(deriveAuthKey(masterKey, "backup-code-hashing"))).toBe(false);
  });

  it("hashes backup codes with the key: same input, same hash; another key, another hash", () => {
    const hasher = new HmacKeyedHasher(deriveAuthKey(masterKey, "backup-code-hashing"));
    const other = new HmacKeyedHasher(deriveAuthKey(randomBytes(32).toString("base64"), "backup-code-hashing"));
    expect(hasher.hash("abcdefgh")).toBe(hasher.hash("abcdefgh"));
    expect(hasher.hash("abcdefgh")).not.toBe(other.hash("abcdefgh"));
  });

  it("checks real TOTP codes, with drift and without reuse", async () => {
    const totp = new OtplibTotpService();
    const secret = totp.newSecret();
    const now = new Date("2026-11-28T10:00:10Z");
    const code = await generate({ secret, epoch: Math.floor(now.getTime() / 1000) });

    const first = await totp.verify(secret, code, now, null);
    expect(first.valid).toBe(true);
    expect((await totp.verify(secret, code, new Date(now.getTime() + 30_000), null)).valid).toBe(true);
    expect((await totp.verify(secret, code, new Date(now.getTime() + 90_000), null)).valid).toBe(false);
    expect((await totp.verify(secret, code, now, first.valid ? first.timeStep : null)).valid).toBe(false);
    expect((await totp.verify(secret, "12ab56", now, null)).valid).toBe(false);
    expect(totp.otpauthUrl(secret, "sara@example.com")).toMatch(/^otpauth:\/\/totp\/Khaled%20Nassar:sara%40example\.com\?/);
  });
});

/** Needs PostgreSQL with migrations applied. */
describe("2FA storage (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const staff = new PrismaStaffRepository(prisma);
  let userId = "";

  beforeAll(async () => {
    await new SyncPermissionCatalog(new PrismaAccessCatalog(prisma, ids)).execute();
    const role = await staff.findRoleByKey("writer");
    userId = ids.newId();
    await staff.create(
      new StaffMember({
        id: userId, name: "2FA test", email: `twofactor-${userId}@example.com`, passwordHash: "x", roleId: role!.id, status: "active",
        mustChangePassword: false, twoFactorEnabled: false, twoFactorSecret: null, twoFactorPendingSecret: null, twoFactorLastStep: null,
        accessEndsAt: null, lastSignInAt: null, dashboardLanguage: "ar", failedSignInCount: 0, lockedUntil: null, lockCount: 0, removedAt: null,
      }),
      null,
    );
  });
  afterAll(() => prisma.$disconnect());

  it("stores sealed secrets and the last time step", async () => {
    const member = (await staff.findById(userId))!;
    member.startTwoFactorSetup(new Uint8Array([1, 2, 3, 4]));
    member.confirmTwoFactor(58810800);
    await staff.save(member);

    const saved = (await staff.findById(userId))!;
    expect([...saved.props.twoFactorSecret!]).toEqual([1, 2, 3, 4]);
    expect(saved.props.twoFactorLastStep).toBe(58810800);
    expect(saved.props.twoFactorEnabled).toBe(true);
  });

  it("uses each backup code once, even when two requests race", async () => {
    const codes = new PrismaBackupCodeRepository(prisma, ids);
    await codes.replaceForUser(userId, ["hash-a", "hash-b"]);

    const [first, second] = await Promise.all([codes.useCode(userId, "hash-a", new Date()), codes.useCode(userId, "hash-a", new Date())]);
    expect([first, second].filter(Boolean)).toHaveLength(1);
    expect(await codes.useCode(userId, "hash-b", new Date())).toBe(true);
    expect(await codes.useCode(userId, "hash-unknown", new Date())).toBe(false);
  });

  it("revokes every session of a person except one", async () => {
    const sessions = new PrismaSessionRepository(prisma);
    const now = new Date();
    const keep = Session.startPartial({ id: ids.newId(), userId, tokenHash: `keep-${userId}`, device: null, country: null }, now);
    const drop = Session.startPartial({ id: ids.newId(), userId, tokenHash: `drop-${userId}`, device: null, country: null }, now);
    await sessions.create(keep);
    await sessions.create(drop);

    await sessions.revokeAllForUser(userId, now, keep.id);

    expect((await sessions.findByTokenHash(`keep-${userId}`))?.props.revokedAt).toBeNull();
    expect((await sessions.findByTokenHash(`drop-${userId}`))?.props.revokedAt).not.toBeNull();
  });
});
