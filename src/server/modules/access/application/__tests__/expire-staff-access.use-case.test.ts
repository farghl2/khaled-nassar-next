import { describe, expect, it } from "vitest";
import { MovableClock, RecordingAuditLog } from "@/server/platform/testing/fakes";
import { Session } from "../../domain/session";
import { ExpireStaffAccess } from "../expire-staff-access.use-case";
import { InMemorySessionRepository } from "./fakes/in-memory-session-repository";
import { InMemoryStaffRepository } from "./fakes/in-memory-staff-repository";
import { NOW, WRITER_ROLE, staffMember } from "./fixtures";

describe("ExpireStaffAccess", () => {
  it("expires active staff whose accessEndsAt is in the past, revokes their sessions, and writes system audit entries", async () => {
    const clock = new MovableClock(NOW);
    const staff = new InMemoryStaffRepository().addRole(WRITER_ROLE);
    const sessions = new InMemorySessionRepository();
    const audit = new RecordingAuditLog();

    const expiredUser = staffMember({
      id: "user-expired",
      email: "expired@example.com",
      status: "active",
      accessEndsAt: new Date(NOW.getTime() - 60_000),
    });
    const futureUser = staffMember({
      id: "user-future",
      email: "future@example.com",
      status: "active",
      accessEndsAt: new Date(NOW.getTime() + 60_000),
    });
    const permanentUser = staffMember({
      id: "user-permanent",
      email: "perm@example.com",
      status: "active",
      accessEndsAt: null,
    });
    const alreadySuspended = staffMember({
      id: "user-suspended",
      email: "susp@example.com",
      status: "suspended",
      accessEndsAt: new Date(NOW.getTime() - 60_000),
    });

    staff.add(expiredUser).add(futureUser).add(permanentUser).add(alreadySuspended);

    const sExpired = Session.startPartial({ id: "s1", userId: expiredUser.id, tokenHash: "h1", device: null, country: null }, NOW);
    sExpired.upgradeToFull(NOW);
    const sFuture = Session.startPartial({ id: "s2", userId: futureUser.id, tokenHash: "h2", device: null, country: null }, NOW);
    sFuture.upgradeToFull(NOW);
    await sessions.create(sExpired);
    await sessions.create(sFuture);

    const useCase = new ExpireStaffAccess(staff, sessions, audit, clock);
    const result = await useCase.execute();

    expect(result).toEqual({ expiredCount: 1 });
    expect((await staff.findById(expiredUser.id))?.props.status).toBe("expired");
    expect((await staff.findById(futureUser.id))?.props.status).toBe("active");
    expect((await staff.findById(permanentUser.id))?.props.status).toBe("active");
    expect((await staff.findById(alreadySuspended.id))?.props.status).toBe("suspended");

    expect((await sessions.findById("s1"))?.props.revokedAt).toEqual(NOW);
    expect((await sessions.findById("s2"))?.props.revokedAt).toBeNull();

    expect(audit.entries).toEqual([
      {
        actorId: null,
        action: "staff_access_expired",
        entityType: "app_user",
        entityId: expiredUser.id,
      },
    ]);
  });

  it("does nothing when no active staff have passed their accessEndsAt", async () => {
    const clock = new MovableClock(NOW);
    const staff = new InMemoryStaffRepository().addRole(WRITER_ROLE).add(staffMember());
    const sessions = new InMemorySessionRepository();
    const audit = new RecordingAuditLog();

    const useCase = new ExpireStaffAccess(staff, sessions, audit, clock);
    const result = await useCase.execute();

    expect(result).toEqual({ expiredCount: 0 });
    expect(audit.entries).toEqual([]);
  });
});
