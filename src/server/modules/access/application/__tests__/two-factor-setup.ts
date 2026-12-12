import { MovableClock, RecordingAuditLog } from "@/server/platform/testing/fakes";
import { Session } from "../../domain/session";
import type { StaffMemberProps } from "../../domain/staff-member";
import { SessionLoader } from "../session-loader";
import { FakePasswordHasher } from "./fakes/fake-password-hasher";
import { FakeTotp } from "./fakes/fake-totp";
import { InMemoryBackupCodes } from "./fakes/in-memory-backup-codes";
import { InMemorySessionRepository } from "./fakes/in-memory-session-repository";
import { InMemoryStaffRepository } from "./fakes/in-memory-staff-repository";
import { ReversibleSecretBox } from "@/server/platform/testing/reversible-secret-box";
import { SequentialTokens } from "./fakes/sequential-tokens";
import { NOW, WRITER_ROLE, staffMember } from "./fixtures";

/** Everything the first-sign-in and 2FA use cases need, with one session for "the-token". */
export async function twoFactorWorld({ level = "partial" as "partial" | "full", member = {} as Partial<StaffMemberProps> } = {}) {
  const clock = new MovableClock(NOW);
  const staff = new InMemoryStaffRepository().addRole(WRITER_ROLE).add(staffMember(member));
  const sessions = new InMemorySessionRepository();
  const tokens = new SequentialTokens();
  const session = Session.startPartial({ id: "session-here", userId: "user-sara", tokenHash: tokens.hash("the-token"), device: null, country: null }, NOW);
  if (level === "full") session.upgradeToFull(NOW);
  await sessions.create(session);
  return {
    clock,
    staff,
    sessions,
    tokens,
    hasher: new FakePasswordHasher(),
    totp: new FakeTotp(),
    secretBox: new ReversibleSecretBox(),
    backupCodes: new InMemoryBackupCodes(),
    audit: new RecordingAuditLog(),
    loader: new SessionLoader(staff, sessions, tokens, clock),
    sara: async () => (await staff.findById("user-sara"))!,
    here: async () => (await sessions.findByTokenHash(tokens.hash("the-token")))!,
  };
}
