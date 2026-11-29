import { RecordingAuditLog } from "@/server/platform/testing/fakes";
import { ChangePassword } from "../../application/change-password.use-case";
import { ConfirmTwoFactorSetup } from "../../application/confirm-two-factor-setup.use-case";
import { StartTwoFactorSetup } from "../../application/start-two-factor-setup.use-case";
import { VerifyTwoFactor } from "../../application/verify-two-factor.use-case";
import { twoFactorWorld } from "../../application/__tests__/two-factor-setup";
import {
  createChangePasswordHandler,
  createConfirmTwoFactorHandler,
  createStartTwoFactorHandler,
  createVerifyTwoFactorHandler,
} from "../two-factor.routes";

const SITE = "https://khaled.example";
const post = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`${SITE}${path}`, {
    method: "POST",
    headers: { Origin: SITE, "Content-Type": "application/json", Cookie: "kn_session=the-token", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

async function routes(options: Parameters<typeof twoFactorWorld>[0] = {}) {
  const w = await twoFactorWorld(options);
  return {
    world: w,
    password: createChangePasswordHandler(() => new ChangePassword(w.loader, w.staff, w.sessions, w.hasher, w.audit, w.clock)),
    setup: createStartTwoFactorHandler(() => new StartTwoFactorSetup(w.loader, w.staff, w.totp, w.secretBox)),
    confirm: createConfirmTwoFactorHandler(() => new ConfirmTwoFactorSetup(w.loader, w.staff, w.sessions, w.totp, w.secretBox, w.backupCodes, w.tokens, new RecordingAuditLog(), w.clock)),
    verify: createVerifyTwoFactorHandler(() => new VerifyTwoFactor(w.loader, w.staff, w.sessions, w.totp, w.secretBox, w.backupCodes, w.tokens, new RecordingAuditLog(), w.clock)),
  };
}

describe("POST /api/auth/password", () => {
  it("sets the new password at first sign-in and says the next step", async () => {
    const { password } = await routes({ member: { mustChangePassword: true, twoFactorEnabled: false } });
    const response = await password(post("/api/auth/password", { newPassword: "Bahar-Gulf-2026!" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { next: "setup_two_factor" } });
  });

  it("puts a weak-password error under the field", async () => {
    const { password } = await routes({ member: { mustChangePassword: true } });
    const response = await password(post("/api/auth/password", { newPassword: "short" }));
    expect(response.status).toBe(422);
    expect((await response.json()).error).toMatchObject({ code: "WEAK_PASSWORD", fieldErrors: { newPassword: ["too_short"] } });
  });

  it("answers 401 without a session and 403 from another site", async () => {
    const { password } = await routes({ member: { mustChangePassword: true } });
    expect((await password(post("/api/auth/password", { newPassword: "Bahar-Gulf-2026!" }, { Cookie: "" }))).status).toBe(401);
    expect((await password(post("/api/auth/password", { newPassword: "Bahar-Gulf-2026!" }, { Origin: "https://evil.example" }))).status).toBe(403);
  });
});

describe("2FA set-up routes", () => {
  it("returns the app link, a QR code as SVG and the key to type by hand", async () => {
    const { setup } = await routes({ member: { twoFactorEnabled: false } });
    const response = await setup(post("/api/auth/two-factor/setup"));
    expect(response.status).toBe(200);
    const { data } = await response.json();
    expect(data.otpauthUrl).toMatch(/^otpauth:\/\/totp\//);
    expect(data.qrSvg).toMatch(/^<svg[\s\S]*<\/svg>\s*$/);
    expect(data.secret).toBe("SECRET1");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("confirms with a code, returns backup codes once and makes the cookie a 30-day one", async () => {
    const { setup, confirm, world } = await routes({ member: { twoFactorEnabled: false } });
    await setup(post("/api/auth/two-factor/setup"));

    const response = await confirm(post("/api/auth/two-factor/confirm", { code: world.totp.codeFor() }));

    expect(response.status).toBe(200);
    expect((await response.json()).data.backupCodes).toHaveLength(10);
    expect(response.headers.get("Set-Cookie")).toContain(`Max-Age=${30 * 24 * 60 * 60}`);
  });

  it("refuses a code that isn't six digits", async () => {
    const { confirm } = await routes({ member: { twoFactorEnabled: false } });
    const response = await confirm(post("/api/auth/two-factor/confirm", { code: "12ab" }));
    expect(response.status).toBe(422);
    expect((await response.json()).error.fieldErrors).toHaveProperty("code");
  });

  it("answers 409 when 2FA is already on", async () => {
    const { setup } = await routes();
    expect((await setup(post("/api/auth/two-factor/setup"))).status).toBe(409);
  });
});

describe("POST /api/auth/two-factor/verify", () => {
  async function signedUp() {
    const r = await routes();
    const sara = await r.world.sara();
    sara.props.twoFactorSecret = r.world.secretBox.seal("SECRET1");
    await r.world.staff.save(sara);
    return r;
  }

  it("finishes sign-in and makes the cookie a 30-day one", async () => {
    const { verify, world } = await signedUp();
    const response = await verify(post("/api/auth/two-factor/verify", { code: world.totp.codeFor() }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { next: "done" } });
    expect(response.headers.get("Set-Cookie")).toContain("kn_session=the-token");
    expect(response.headers.get("Set-Cookie")).toContain(`Max-Age=${30 * 24 * 60 * 60}`);
  });

  it("puts a wrong code under the field", async () => {
    const { verify } = await signedUp();
    const response = await verify(post("/api/auth/two-factor/verify", { code: "000001" }));
    expect(response.status).toBe(422);
    expect((await response.json()).error).toMatchObject({ code: "INVALID_TWO_FACTOR_CODE", fieldErrors: { code: ["invalid"] } });
  });

  it("needs exactly one of a code or a backup code", async () => {
    const { verify } = await signedUp();
    expect((await verify(post("/api/auth/two-factor/verify", {}))).status).toBe(422);
    expect((await verify(post("/api/auth/two-factor/verify", { code: "123456", backupCode: "abcd-efgh" }))).status).toBe(422);
  });
});
