import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import { InvalidTwoFactorCodeError, TooManyCodesError, WrongSignInStepError } from "../../domain/access-errors";
import { VerifyTwoFactor } from "../verify-two-factor.use-case";
import { NOW } from "./fixtures";
import { twoFactorWorld } from "./two-factor-setup";

type World = Awaited<ReturnType<typeof twoFactorWorld>>;
const verify = (w: World) => new VerifyTwoFactor(w.loader, w.staff, w.sessions, w.totp, w.secretBox, w.backupCodes, w.tokens, w.audit, w.clock);

async function signedUpWorld(options: Parameters<typeof twoFactorWorld>[0] = {}) {
  const world = await twoFactorWorld(options);
  const sara = await world.sara();
  sara.props.twoFactorSecret = world.secretBox.seal("SECRET1");
  sara.props.twoFactorLastStep = 90;
  await world.staff.save(sara);
  await world.backupCodes.replaceForUser("user-sara", [world.tokens.hash("abcdefgh")]);
  return world;
}

describe("VerifyTwoFactor (F-J01)", () => {
  it("finishes sign-in with the app's code", async () => {
    const world = await signedUpWorld();

    await verify(world).execute({ token: "the-token", code: world.totp.codeFor() });

    expect((await world.here()).props.level).toBe("full");
    expect((await world.sara()).props).toMatchObject({ twoFactorLastStep: 100, lastSignInAt: NOW });
    expect(world.audit.entries).toEqual([expect.objectContaining({ action: "sign_in", details: { method: "authenticator" } })]);
  });

  it("refuses the same code twice", async () => {
    const world = await signedUpWorld();
    const sara = await world.sara();
    sara.props.twoFactorLastStep = 100;
    await world.staff.save(sara);
    await expect(verify(world).execute({ token: "the-token", code: world.totp.codeFor(100) })).rejects.toThrow(InvalidTwoFactorCodeError);
  });

  it("accepts a backup code once, however it is typed", async () => {
    const world = await signedUpWorld();
    await verify(world).execute({ token: "the-token", backupCode: "ABCD-efgh" });
    expect((await world.here()).props.level).toBe("full");
    expect(world.audit.entries[0]?.details).toEqual({ method: "backup_code" });

    const again = await signedUpWorld();
    await again.backupCodes.useCode("user-sara", again.tokens.hash("abcdefgh"), NOW);
    await expect(verify(again).execute({ token: "the-token", backupCode: "abcd-efgh" })).rejects.toThrow(InvalidTwoFactorCodeError);
  });

  it("ends the session after five wrong codes", async () => {
    const world = await signedUpWorld();
    for (let i = 0; i < 4; i++) await expect(verify(world).execute({ token: "the-token", code: "000001" })).rejects.toThrow(InvalidTwoFactorCodeError);
    await expect(verify(world).execute({ token: "the-token", code: "000001" })).rejects.toThrow(TooManyCodesError);
    await expect(verify(world).execute({ token: "the-token", code: world.totp.codeFor() })).rejects.toThrow(UnauthenticatedError);
  });

  it("is only for a sign-in in progress", async () => {
    const world = await signedUpWorld({ level: "full" });
    await expect(verify(world).execute({ token: "the-token", code: world.totp.codeFor() })).rejects.toThrow(WrongSignInStepError);
  });

  it("asks for the new password first when one is required", async () => {
    const world = await signedUpWorld({ member: { mustChangePassword: true } });
    await expect(verify(world).execute({ token: "the-token", code: world.totp.codeFor() })).rejects.toThrow(WrongSignInStepError);
  });
});
