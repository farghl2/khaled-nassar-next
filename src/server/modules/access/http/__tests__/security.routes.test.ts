import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { InMemoryRateLimiter, MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { PrismaAuditLog } from "@/server/platform/audit/prisma-audit-log";
import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { ChangePassword } from "../../application/change-password.use-case";
import { ConfirmTwoFactorSetup } from "../../application/confirm-two-factor-setup.use-case";
import { ExpireStaffAccess } from "../../application/expire-staff-access.use-case";
import { GetCurrentActor } from "../../application/get-current-actor.use-case";
import { ListMySessions } from "../../application/list-my-sessions.use-case";
import { RegenerateBackupCodes } from "../../application/regenerate-backup-codes.use-case";
import { RevokeOtherSessions } from "../../application/revoke-other-sessions.use-case";
import { RevokeSession } from "../../application/revoke-session.use-case";
import { SessionLoader } from "../../application/session-loader";
import { SignIn } from "../../application/sign-in.use-case";
import { SignOut } from "../../application/sign-out.use-case";
import { StartTwoFactorSetup } from "../../application/start-two-factor-setup.use-case";
import { UpdateMyPreferences } from "../../application/update-my-preferences.use-case";
import { VerifyTwoFactor } from "../../application/verify-two-factor.use-case";
import { Session } from "../../domain/session";
import { FakePasswordHasher } from "../../application/__tests__/fakes/fake-password-hasher";
import { FakeTotp } from "../../application/__tests__/fakes/fake-totp";
import { InMemoryBackupCodes } from "../../application/__tests__/fakes/in-memory-backup-codes";
import { InMemorySessionRepository } from "../../application/__tests__/fakes/in-memory-session-repository";
import { InMemoryStaffRepository } from "../../application/__tests__/fakes/in-memory-staff-repository";
import { ReversibleSecretBox } from "@/server/platform/testing/reversible-secret-box";
import { SequentialTokens } from "../../application/__tests__/fakes/sequential-tokens";
import { NOW, WRITER_ROLE, staffMember } from "../../application/__tests__/fixtures";
import { CookieActorResolver } from "../cookie-actor-resolver";
import { createGetMeHandler, createSignInHandler } from "../auth.routes";
import { createListMySessionsHandler, createUpdateMeHandler } from "../account.routes";
import { createChangePasswordHandler, createVerifyTwoFactorHandler } from "../two-factor.routes";

const SITE = "http://localhost:3000";
const PARTIAL_TOKEN = "partial-session-token";
const FULL_TOKEN = "full-session-token";
const MEMBER_ID = "0193f2d0-0000-7000-8000-000000000001";

const ALLOWLISTED_PATHS = new Set([
  "/api/health",
  "/api/openapi.json",
  "/api/auth/sign-in",
  "/api/auth/sign-out",
  "/api/auth/password",
  "/api/auth/two-factor/setup",
  "/api/auth/two-factor/confirm",
  "/api/auth/two-factor/verify",
  // Vercel Cron: protected by CRON_SECRET instead of a session (platform/http/__tests__/cron-handler.test.ts).
  "/api/cron/nightly",
  // Every-minute publishing of scheduled articles (spec 03 §2.3), same CRON_SECRET check.
  "/api/cron/publish-due",
  // Spec 06 §5: the breaking banner readers see, no session, CDN-cached (live/http/__tests__/breaking.routes.test.ts).
  "/api/public/breaking",
  // Spec 06 §5: the live page's polling and "See more", no session, CDN-cached (live/http/live.routes.ts).
  "/api/public/live/[slug]",
  "/api/public/live/[slug]/updates",
  // Spec 09 §3.6: the contact form, no session; protected by the form ticket, rate limits and the Origin check.
  "/api/public/forms/ticket",
  "/api/public/contact-messages",
  // Spec 11 §2.3: the article view beacon, no session; Origin check, size limit and a per-IP rate limit; always 204.
  "/api/public/views",
  // Spec 10 §5: the proofreading request form and its sample upload, guarded like the contact form.
  "/api/public/proofreading-requests",
  "/api/public/proofreading-requests/sample-uploads",
]);

function createWorld() {
  const clock = new MovableClock(NOW);
  const tokens = new SequentialTokens();
  const hasher = new FakePasswordHasher();
  const totp = new FakeTotp();
  const secretBox = new ReversibleSecretBox();
  const backupCodes = new InMemoryBackupCodes();
  const audit = new RecordingAuditLog();
  const ids = new SequentialIds();
  const rateLimiter = new InMemoryRateLimiter(clock);

  const member = staffMember({
    id: MEMBER_ID,
    twoFactorEnabled: true,
    twoFactorSecret: secretBox.seal("TOTP-SECRET-XYZ"),
  });
  const staff = new InMemoryStaffRepository().addRole(WRITER_ROLE).add(member);
  const sessions = new InMemorySessionRepository();

  const partial = Session.startPartial(
    { id: "s-partial", userId: MEMBER_ID, tokenHash: tokens.hash(PARTIAL_TOKEN), device: "Chrome", country: "KW" },
    NOW,
  );
  const full = Session.startPartial(
    { id: "s-full", userId: MEMBER_ID, tokenHash: tokens.hash(FULL_TOKEN), device: "Firefox", country: "KW" },
    NOW,
  );
  full.upgradeToFull(NOW);

  void sessions.create(partial);
  void sessions.create(full);

  const loader = new SessionLoader(staff, sessions, tokens, clock);
  const getCurrentActor = () => new GetCurrentActor(loader, sessions);
  const actorResolver = () => new CookieActorResolver(getCurrentActor);

  return {
    clock,
    tokens,
    hasher,
    totp,
    secretBox,
    backupCodes,
    audit,
    ids,
    rateLimiter,
    staff,
    sessions,
    loader,
    actorResolver,
    useCases: {
      signIn: () => new SignIn(staff, sessions, hasher, tokens, rateLimiter, audit, ids, clock),
      signOut: () => new SignOut(sessions, tokens, clock),
      getCurrentActor,
      changePassword: () => new ChangePassword(loader, staff, sessions, hasher, audit, clock),
      startTwoFactorSetup: () => new StartTwoFactorSetup(loader, staff, totp, secretBox),
      confirmTwoFactorSetup: () => new ConfirmTwoFactorSetup(loader, staff, sessions, totp, secretBox, backupCodes, tokens, audit, clock),
      verifyTwoFactor: () => new VerifyTwoFactor(loader, staff, sessions, totp, secretBox, backupCodes, tokens, audit, clock),
      updateMyPreferences: () => new UpdateMyPreferences(loader, staff),
      listMySessions: () => new ListMySessions(loader, sessions),
      revokeSession: () => new RevokeSession(loader, sessions),
      revokeOtherSessions: () => new RevokeOtherSessions(loader, sessions),
      regenerateBackupCodes: () => new RegenerateBackupCodes(loader, staff, totp, secretBox, backupCodes, tokens, audit),
      expireStaffAccess: () => new ExpireStaffAccess(staff, sessions, audit, clock),
    },
  };
}

const mockState = { world: createWorld() };

vi.mock("@/server/composition/composition-root", () => ({
  actorResolver: () => mockState.world.actorResolver(),
  useCases: {
    checkHealth: () => {
      throw new Error("not used in auth check");
    },
    signIn: () => mockState.world.useCases.signIn(),
    signOut: () => mockState.world.useCases.signOut(),
    getCurrentActor: () => mockState.world.useCases.getCurrentActor(),
    changePassword: () => mockState.world.useCases.changePassword(),
    startTwoFactorSetup: () => mockState.world.useCases.startTwoFactorSetup(),
    confirmTwoFactorSetup: () => mockState.world.useCases.confirmTwoFactorSetup(),
    verifyTwoFactor: () => mockState.world.useCases.verifyTwoFactor(),
    updateMyPreferences: () => mockState.world.useCases.updateMyPreferences(),
    listMySessions: () => mockState.world.useCases.listMySessions(),
    revokeSession: () => mockState.world.useCases.revokeSession(),
    revokeOtherSessions: () => mockState.world.useCases.revokeOtherSessions(),
    regenerateBackupCodes: () => mockState.world.useCases.regenerateBackupCodes(),
  },
}));

function findApiRouteFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findApiRouteFiles(fullPath));
    } else if (entry.name === "route.ts") {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function toApiPath(apiRoot: string, filePath: string): string {
  const rel = relative(apiRoot, filePath).replace(/\\/g, "/");
  const withoutFile = rel === "route.ts" ? "" : `/${rel.replace(/\/route\.ts$/, "")}`;
  return `/api${withoutFile}`;
}

const HTTP_METHODS = ["GET", "POST", "PATCH", "PUT", "DELETE"] as const;

describe("API security & secret redaction", () => {
  // Imports every route module, so it gets a longer timeout on a loaded machine.
  it("refuses every non-allowlisted /api route without a full session", async () => {
    const apiRoot = join(process.cwd(), "app", "api");
    const routeFiles = findApiRouteFiles(apiRoot);
    expect(routeFiles.length).toBeGreaterThan(0);

    const protectedRoutes = routeFiles.filter((file) => !ALLOWLISTED_PATHS.has(toApiPath(apiRoot, file)));
    expect(protectedRoutes.length).toBeGreaterThan(0);

    for (const file of protectedRoutes) {
      mockState.world = createWorld();
      const apiPath = toApiPath(apiRoot, file);
      const routeModule = (await import(pathToFileURL(file).href)) as Record<
        string,
        ((req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>) | undefined
      >;

      for (const method of HTTP_METHODS) {
        const handler = routeModule[method];
        if (!handler) continue;

        const isWrite = method !== "GET";
        const baseHeaders: Record<string, string> = isWrite ? { Origin: SITE, "Content-Type": "application/json" } : {};
        const body = isWrite ? JSON.stringify({ dashboardLanguage: "en", code: "123456" }) : undefined;
        const ctx = { params: Promise.resolve({ id: "01950000-0000-7000-8000-000000000099" }) };

        const unauthRes = await handler(new Request(`${SITE}${apiPath}`, { method, headers: baseHeaders, body }), ctx);
        expect(unauthRes.status, `${method} ${apiPath} without session should be 401`).toBe(401);

        const partialRes = await handler(
          new Request(`${SITE}${apiPath}`, {
            method,
            headers: { ...baseHeaders, Cookie: `kn_session=${PARTIAL_TOKEN}` },
            body,
          }),
          ctx,
        );
        expect(partialRes.status, `${method} ${apiPath} with partial session should be 403`).toBe(403);
        const partialJson = (await partialRes.json()) as { error?: { code?: string } };
        expect(partialJson.error?.code, `${method} ${apiPath} partial session code`).toBe("SIGN_IN_NOT_FINISHED");
      }
    }
  }, 20_000);

  it("never leaks passwords, hashes, tokens, or 2FA secrets in API responses", async () => {
    const w = createWorld();
    const signInRoute = createSignInHandler(w.useCases.signIn);
    const getMeRoute = createGetMeHandler(w.actorResolver);
    const patchMeRoute = createUpdateMeHandler(w.useCases.updateMyPreferences);
    const listSessionsRoute = createListMySessionsHandler(w.useCases.listMySessions);
    const changePasswordRoute = createChangePasswordHandler(w.useCases.changePassword);
    const verifyRoute = createVerifyTwoFactorHandler(w.useCases.verifyTwoFactor);

    const forbiddenValues = [
      "Correct-Horse-9",
      "hashed:Correct-Horse-9",
      "TOTP-SECRET-XYZ",
      FULL_TOKEN,
      PARTIAL_TOKEN,
      w.tokens.hash(FULL_TOKEN),
      w.tokens.hash(PARTIAL_TOKEN),
    ];
    const forbiddenKeys = /passwordHash|tokenHash|twoFactorSecret|twoFactorPendingSecret|codeHash/i;

    const responses = [
      await signInRoute(
        new Request(`${SITE}/api/auth/sign-in`, {
          method: "POST",
          headers: { Origin: SITE, "Content-Type": "application/json" },
          body: JSON.stringify({ email: "sara@example.com", password: "Correct-Horse-9" }),
        }),
      ),
      await getMeRoute(new Request(`${SITE}/api/auth/me`, { headers: { Cookie: `kn_session=${FULL_TOKEN}` } })),
      await patchMeRoute(
        new Request(`${SITE}/api/auth/me`, {
          method: "PATCH",
          headers: { Origin: SITE, Cookie: `kn_session=${FULL_TOKEN}`, "Content-Type": "application/json" },
          body: JSON.stringify({ dashboardLanguage: "en" }),
        }),
      ),
      await listSessionsRoute(new Request(`${SITE}/api/auth/sessions`, { headers: { Cookie: `kn_session=${FULL_TOKEN}` } })),
      await verifyRoute(
        new Request(`${SITE}/api/auth/two-factor/verify`, {
          method: "POST",
          headers: { Origin: SITE, Cookie: `kn_session=${PARTIAL_TOKEN}`, "Content-Type": "application/json" },
          body: JSON.stringify({ code: w.totp.codeFor() }),
        }),
      ),
      await changePasswordRoute(
        new Request(`${SITE}/api/auth/password`, {
          method: "POST",
          headers: { Origin: SITE, Cookie: `kn_session=${FULL_TOKEN}`, "Content-Type": "application/json" },
          body: JSON.stringify({ currentPassword: "Correct-Horse-9", newPassword: "New-Strong-Password-2026!" }),
        }),
      ),
    ];

    for (const res of responses) {
      const text = await res.text();
      expect(res.status).toBeLessThan(400);
      expect(forbiddenKeys.test(text)).toBe(false);
      for (const secret of forbiddenValues) {
        expect(text).not.toContain(secret);
      }
    }
  });

  it("never stores passwords, hashes, tokens, or 2FA secrets in audit log entries", async () => {
    const w = createWorld();
    const recorded: unknown[] = [];
    const fakePrisma = {
      auditLog: {
        create: async ({ data }: { data: unknown }) => {
          recorded.push(data);
          return data;
        },
      },
    } as unknown as PrismaClient;

    const prismaAudit = new PrismaAuditLog(fakePrisma, w.ids);

    await prismaAudit.record({
      actorId: MEMBER_ID,
      action: "test_redaction",
      entityType: "app_user",
      entityId: MEMBER_ID,
      details: {
        password: "Correct-Horse-9",
        passwordHash: "hashed:secret",
        token: FULL_TOKEN,
        twoFactorSecret: "TOTP-SECRET-XYZ",
        backupCodes: ["aaaa-bbbb"],
        safeField: "visible",
      },
    });

    const serialized = JSON.stringify(recorded);
    expect(serialized).not.toContain("Correct-Horse-9");
    expect(serialized).not.toContain("hashed:secret");
    expect(serialized).not.toContain(FULL_TOKEN);
    expect(serialized).not.toContain("TOTP-SECRET-XYZ");
    expect(serialized).not.toContain("aaaa-bbbb");
    expect(serialized).toContain("visible");

    // Also run real access use cases and verify their audit entries contain no secrets
    await w.useCases.signIn().execute({
      email: "sara@example.com",
      password: "Correct-Horse-9",
      client: { ipAddress: "127.0.0.1", userAgent: "Vitest", country: "KW" },
    });
    await w.useCases.verifyTwoFactor().execute({
      token: PARTIAL_TOKEN,
      code: w.totp.codeFor(),
    });
    await w.useCases.changePassword().execute({
      token: FULL_TOKEN,
      currentPassword: "Correct-Horse-9",
      newPassword: "New-Strong-Password-2026!",
    });
    w.totp.currentStep += 1;
    await w.useCases.regenerateBackupCodes().execute({
      token: FULL_TOKEN,
      code: w.totp.codeFor(),
    });

    const useCaseAuditText = JSON.stringify(w.audit.entries);
    expect(useCaseAuditText).not.toContain("Correct-Horse-9");
    expect(useCaseAuditText).not.toContain("New-Strong-Password-2026!");
    expect(useCaseAuditText).not.toContain("TOTP-SECRET-XYZ");
    expect(useCaseAuditText).not.toContain(FULL_TOKEN);
    expect(useCaseAuditText).not.toContain(PARTIAL_TOKEN);
  });
});
