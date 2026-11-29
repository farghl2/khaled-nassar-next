import { InvalidTwoFactorCodeError, TooManyCodesError, WrongSignInStepError } from "../../domain/access-errors";
import { ConfirmTwoFactorSetup } from "../confirm-two-factor-setup.use-case";
import { StartTwoFactorSetup } from "../start-two-factor-setup.use-case";
import { NOW } from "./fixtures";
import { twoFactorWorld } from "./two-factor-setup";

type World = Awaited<ReturnType<typeof twoFactorWorld>>;
const start = (w: World) => new StartTwoFactorSetup(w.loader, w.staff, w.totp, w.secretBox);
const confirm = (w: World) => new ConfirmTwoFactorSetup(w.loader, w.staff, w.sessions, w.totp, w.secretBox, w.backupCodes, w.tokens, w.audit, w.clock);
const newcomer = { twoFactorEnabled: false };

describe("StartTwoFactorSetup", () => {
  it("makes a secret for the authenticator app and keeps it pending, encrypted", async () => {
    const world = await twoFactorWorld({ member: newcomer });

    const setup = await start(world).execute({ token: "the-token" });

    expect(setup).toEqual({ secret: "SECRET1", otpauthUrl: "otpauth://totp/Khaled%20Nassar:sara%40example.com?secret=SECRET1" });
    const sara = await world.sara();
    expect(world.secretBox.open(sara.props.twoFactorPendingSecret!)).toBe("SECRET1");
    expect(sara.props.twoFactorEnabled).toBe(false);
  });

  it("refuses when 2FA is already on", async () => {
    const world = await twoFactorWorld();
    await expect(start(world).execute({ token: "the-token" })).rejects.toThrow(WrongSignInStepError);
  });

  it("asks for the new password first when one is required", async () => {
    const world = await twoFactorWorld({ member: { ...newcomer, mustChangePassword: true } });
    await expect(start(world).execute({ token: "the-token" })).rejects.toThrow(WrongSignInStepError);
  });
});

describe("ConfirmTwoFactorSetup", () => {
  it("turns 2FA on, hands out ten backup codes once and finishes sign-in", async () => {
    const world = await twoFactorWorld({ member: newcomer });
    await start(world).execute({ token: "the-token" });

    const { backupCodes } = await confirm(world).execute({ token: "the-token", code: world.totp.codeFor() });

    expect(backupCodes).toHaveLength(10);
    const sara = await world.sara();
    expect(sara.props).toMatchObject({ twoFactorEnabled: true, twoFactorPendingSecret: null, twoFactorLastStep: 100, lastSignInAt: NOW });
    expect(world.backupCodes.codes.get("user-sara")?.map((code) => code.hash)).toEqual(backupCodes.map((code) => world.tokens.hash(code.replace("-", ""))));
    expect((await world.here()).props.level).toBe("full");
    expect(world.audit.actions()).toEqual(["two_factor_enabled", "sign_in"]);
    expect(JSON.stringify(world.audit.entries)).not.toContain(backupCodes[0]!);
  });

  it("refuses a wrong code and ends the session after five", async () => {
    const world = await twoFactorWorld({ member: newcomer });
    await start(world).execute({ token: "the-token" });
    for (let i = 0; i < 4; i++) await expect(confirm(world).execute({ token: "the-token", code: "999999" })).rejects.toThrow(InvalidTwoFactorCodeError);
    await expect(confirm(world).execute({ token: "the-token", code: "999999" })).rejects.toThrow(TooManyCodesError);
    expect((await world.here()).isActive(NOW)).toBe(false);
  });

  it("refuses when set-up wasn't started", async () => {
    const world = await twoFactorWorld({ member: newcomer });
    await expect(confirm(world).execute({ token: "the-token", code: world.totp.codeFor() })).rejects.toThrow(WrongSignInStepError);
  });
});
