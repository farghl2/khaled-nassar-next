import { describe, expect, it } from "vitest";
import { NOW } from "../../application/__tests__/fixtures";
import { twoFactorWorld } from "../../application/__tests__/two-factor-setup";
import { ListMySessions } from "../../application/list-my-sessions.use-case";
import { RegenerateBackupCodes } from "../../application/regenerate-backup-codes.use-case";
import { RevokeOtherSessions } from "../../application/revoke-other-sessions.use-case";
import { RevokeSession } from "../../application/revoke-session.use-case";
import { UpdateMyPreferences } from "../../application/update-my-preferences.use-case";
import { Session } from "../../domain/session";
import {
  createListMySessionsHandler,
  createRegenerateBackupCodesHandler,
  createRevokeOtherSessionsHandler,
  createRevokeSessionHandler,
  createUpdateMeHandler,
} from "../account.routes";

const SITE = "http://localhost:3000";
const OTHER_ID = "01950000-0000-7000-8000-000000000002";

async function buildRoutes() {
  const world = await twoFactorWorld({ level: "full", member: { twoFactorEnabled: true, twoFactorLastStep: 99 } });
  const sara = await world.sara();
  sara.props.twoFactorSecret = world.secretBox.seal("SECRET");
  await world.staff.save(sara);

  const s2 = Session.startPartial({ id: OTHER_ID, userId: "user-sara", tokenHash: world.tokens.hash("tok-2"), device: "Safari", country: "KW" }, NOW);
  s2.upgradeToFull(NOW);
  await world.sessions.create(s2);

  return {
    patchMe: createUpdateMeHandler(() => new UpdateMyPreferences(world.loader, world.staff)),
    listSessions: createListMySessionsHandler(() => new ListMySessions(world.loader, world.sessions)),
    revokeSession: createRevokeSessionHandler(() => new RevokeSession(world.loader, world.sessions)),
    revokeOthers: createRevokeOtherSessionsHandler(() => new RevokeOtherSessions(world.loader, world.sessions)),
    regenCodes: createRegenerateBackupCodesHandler(
      () => new RegenerateBackupCodes(world.loader, world.staff, world.totp, world.secretBox, world.backupCodes, { hash: (v) => `h:${v}` }, world.audit),
    ),
    totp: world.totp,
  };
}

describe("Account routes", () => {
  it("PATCH /api/auth/me updates dashboardLanguage and enforces Origin", async () => {
    const { patchMe } = await buildRoutes();

    const badOrigin = await patchMe(
      new Request(`${SITE}/api/auth/me`, {
        method: "PATCH",
        headers: { Origin: "https://evil.example", Cookie: "kn_session=the-token", "Content-Type": "application/json" },
        body: JSON.stringify({ dashboardLanguage: "en" }),
      }),
    );
    expect(badOrigin.status).toBe(403);

    const res = await patchMe(
      new Request(`${SITE}/api/auth/me`, {
        method: "PATCH",
        headers: { Origin: SITE, Cookie: "kn_session=the-token", "Content-Type": "application/json" },
        body: JSON.stringify({ dashboardLanguage: "en" }),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { dashboardLanguage: string } };
    expect(body.data.dashboardLanguage).toBe("en");
  });

  it("GET /api/auth/sessions, DELETE /api/auth/sessions/[id], and POST /api/auth/sessions/revoke-others", async () => {
    const { listSessions, revokeSession, revokeOthers } = await buildRoutes();

    const unauth = await listSessions(new Request(`${SITE}/api/auth/sessions`));
    expect(unauth.status).toBe(401);

    const listRes = await listSessions(new Request(`${SITE}/api/auth/sessions`, { headers: { Cookie: "kn_session=the-token" } }));
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { data: Array<{ id: string; current: boolean }> };
    expect(listBody.data).toHaveLength(2);

    const delRes = await revokeSession(
      new Request(`${SITE}/api/auth/sessions/${OTHER_ID}`, { method: "DELETE", headers: { Origin: SITE, Cookie: "kn_session=the-token" } }),
      { params: Promise.resolve({ id: OTHER_ID }) },
    );
    expect(delRes.status).toBe(204);

    const othersRes = await revokeOthers(
      new Request(`${SITE}/api/auth/sessions/revoke-others`, { method: "POST", headers: { Origin: SITE, Cookie: "kn_session=the-token" } }),
    );
    expect(othersRes.status).toBe(204);
  });

  it("POST /api/auth/backup-codes returns 10 new codes for valid TOTP and 422 for wrong code", async () => {
    const { regenCodes, totp } = await buildRoutes();

    const bad = await regenCodes(
      new Request(`${SITE}/api/auth/backup-codes`, {
        method: "POST",
        headers: { Origin: SITE, Cookie: "kn_session=the-token", "Content-Type": "application/json" },
        body: JSON.stringify({ code: "000000" }),
      }),
    );
    expect(bad.status).toBe(422);

    const ok = await regenCodes(
      new Request(`${SITE}/api/auth/backup-codes`, {
        method: "POST",
        headers: { Origin: SITE, Cookie: "kn_session=the-token", "Content-Type": "application/json" },
        body: JSON.stringify({ code: totp.codeFor() }),
      }),
    );
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as { data: { backupCodes: string[] } };
    expect(body.data.backupCodes).toHaveLength(10);
  });
});
