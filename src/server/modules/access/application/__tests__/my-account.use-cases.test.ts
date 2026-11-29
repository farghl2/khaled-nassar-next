import { describe, expect, it } from "vitest";
import { NotFoundError } from "@/server/platform/errors/application-errors";
import { InvalidTwoFactorCodeError } from "../../domain/access-errors";
import { Session } from "../../domain/session";
import { ListMySessions } from "../list-my-sessions.use-case";
import { RegenerateBackupCodes } from "../regenerate-backup-codes.use-case";
import { RevokeOtherSessions } from "../revoke-other-sessions.use-case";
import { RevokeSession } from "../revoke-session.use-case";
import { UpdateMyPreferences } from "../update-my-preferences.use-case";
import { NOW } from "./fixtures";
import { twoFactorWorld } from "./two-factor-setup";

async function setup() {
  const world = await twoFactorWorld({
    level: "full",
    member: { twoFactorEnabled: true, twoFactorLastStep: 99 },
  });
  const sara = await world.sara();
  sara.props.twoFactorSecret = world.secretBox.seal("SECRET-123");
  await world.staff.save(sara);

  const other = Session.startPartial({ id: "sess-2", userId: "user-sara", tokenHash: world.tokens.hash("tok-2"), device: "Safari · iPhone", country: "KW" }, NOW);
  other.upgradeToFull(NOW);
  const stranger = Session.startPartial({ id: "sess-3", userId: "user-other", tokenHash: world.tokens.hash("tok-3"), device: "Firefox", country: null }, NOW);
  stranger.upgradeToFull(NOW);

  await world.sessions.create(other);
  await world.sessions.create(stranger);

  return world;
}

describe("My account use cases", () => {
  it("UpdateMyPreferences updates dashboardLanguage and returns updated actor", async () => {
    const { loader, staff, sara } = await setup();
    const useCase = new UpdateMyPreferences(loader, staff);

    const actor = await useCase.execute({ token: "the-token", dashboardLanguage: "en" });

    expect(actor.dashboardLanguage).toBe("en");
    expect((await sara()).props.dashboardLanguage).toBe("en");
  });

  it("ListMySessions returns active full sessions and marks the current device", async () => {
    const { loader, sessions } = await setup();
    const list = await new ListMySessions(loader, sessions).execute("the-token");

    expect(list).toHaveLength(2);
    expect(list.find((s) => s.id === "session-here")?.current).toBe(true);
    expect(list.find((s) => s.id === "sess-2")?.current).toBe(false);
  });

  it("RevokeSession revokes own session and refuses another user's session", async () => {
    const { loader, sessions } = await setup();
    const useCase = new RevokeSession(loader, sessions);

    await useCase.execute({ token: "the-token", sessionId: "sess-2" });
    expect((await sessions.findById("sess-2"))?.props.revokedAt).toEqual(NOW);

    await expect(useCase.execute({ token: "the-token", sessionId: "sess-3" })).rejects.toBeInstanceOf(NotFoundError);
  });

  it("RevokeOtherSessions revokes all sessions except current", async () => {
    const { loader, sessions } = await setup();
    await new RevokeOtherSessions(loader, sessions).execute("the-token");

    expect((await sessions.findById("session-here"))?.props.revokedAt).toBeNull();
    expect((await sessions.findById("sess-2"))?.props.revokedAt).toEqual(NOW);
  });

  it("RegenerateBackupCodes verifies TOTP, replaces codes, prevents step reuse, and audits", async () => {
    const { loader, staff, totp, secretBox, backupCodes, audit } = await setup();
    const codeHasher = { hash: (value: string) => `hmac:${value}` };
    const useCase = new RegenerateBackupCodes(loader, staff, totp, secretBox, backupCodes, codeHasher, audit);

    const code = totp.codeFor();
    const { backupCodes: codes } = await useCase.execute({ token: "the-token", code });

    expect(codes).toHaveLength(10);
    expect(backupCodes.codes.get("user-sara")).toHaveLength(10);
    expect(audit.entries.at(-1)?.action).toBe("backup_codes_regenerated");

    await expect(useCase.execute({ token: "the-token", code })).rejects.toBeInstanceOf(InvalidTwoFactorCodeError);

    const sara = await (await import("./two-factor-setup")).twoFactorWorld({ level: "full", member: { twoFactorEnabled: false } });
    const noTwoFactorUseCase = new RegenerateBackupCodes(sara.loader, sara.staff, sara.totp, sara.secretBox, sara.backupCodes, codeHasher, sara.audit);
    await expect(noTwoFactorUseCase.execute({ token: "the-token", code })).rejects.toBeInstanceOf(InvalidTwoFactorCodeError);
  });
});
