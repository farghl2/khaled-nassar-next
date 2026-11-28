import { Session } from "../../domain/session";
import { InvalidCredentialsError, WeakPasswordError, WrongSignInStepError } from "../../domain/access-errors";
import { ChangePassword } from "../change-password.use-case";
import { NOW } from "./fixtures";
import { twoFactorWorld } from "./two-factor-setup";

const make = (world: Awaited<ReturnType<typeof twoFactorWorld>>) => new ChangePassword(world.loader, world.staff, world.sessions, world.hasher, world.audit, world.clock);

describe("ChangePassword", () => {
  it("lets a new member choose a password at first sign-in, then asks to set up 2FA", async () => {
    const world = await twoFactorWorld({ member: { mustChangePassword: true, twoFactorEnabled: false } });

    const { next } = await make(world).execute({ token: "the-token", newPassword: "Bahar-Gulf-2026!" });

    expect(next).toBe("setup_two_factor");
    expect((await world.sara()).props).toMatchObject({ passwordHash: "hashed:Bahar-Gulf-2026!", mustChangePassword: false });
    expect(world.audit.actions()).toEqual(["password_changed"]);
  });

  it("signs out the person's other devices but keeps this one", async () => {
    const world = await twoFactorWorld({ level: "full" });
    const other = Session.startPartial({ id: "session-other", userId: "user-sara", tokenHash: "x", device: null, country: null }, NOW);
    other.upgradeToFull(NOW);
    await world.sessions.create(other);

    await make(world).execute({ token: "the-token", currentPassword: "Correct-Horse-9", newPassword: "Bahar-Gulf-2026!" });

    expect(world.sessions.sessions.get("session-other")?.props.revokedAt).toEqual(NOW);
    expect(world.sessions.sessions.get("session-here")?.props.revokedAt).toBeNull();
  });

  it("asks for the current password on a finished sign-in", async () => {
    const world = await twoFactorWorld({ level: "full" });
    await expect(make(world).execute({ token: "the-token", newPassword: "Bahar-Gulf-2026!" })).rejects.toThrow(InvalidCredentialsError);
    await expect(make(world).execute({ token: "the-token", currentPassword: "wrong", newPassword: "Bahar-Gulf-2026!" })).rejects.toThrow(InvalidCredentialsError);
    await expect(make(world).execute({ token: "the-token", currentPassword: "Correct-Horse-9", newPassword: "Bahar-Gulf-2026!" })).resolves.toEqual({ next: "done" });
  });

  it("refuses a weak password and says why", async () => {
    const world = await twoFactorWorld({ member: { mustChangePassword: true } });
    const error = await make(world).execute({ token: "the-token", newPassword: "short" }).catch((thrown) => thrown);
    expect(error).toBeInstanceOf(WeakPasswordError);
    expect(error.fieldErrors.newPassword).toContain("too_short");
  });

  it("doesn't change the password mid sign-in unless it is required", async () => {
    const world = await twoFactorWorld();
    await expect(make(world).execute({ token: "the-token", newPassword: "Bahar-Gulf-2026!" })).rejects.toThrow(WrongSignInStepError);
  });
});
