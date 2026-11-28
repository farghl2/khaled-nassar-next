import { InMemoryRateLimiter, MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { Session } from "../../domain/session";
import { GetCurrentActor } from "../../application/get-current-actor.use-case";
import { SessionLoader } from "../../application/session-loader";
import { SignIn } from "../../application/sign-in.use-case";
import { SignOut } from "../../application/sign-out.use-case";
import { FakePasswordHasher } from "../../application/__tests__/fakes/fake-password-hasher";
import { InMemorySessionRepository } from "../../application/__tests__/fakes/in-memory-session-repository";
import { InMemoryStaffRepository } from "../../application/__tests__/fakes/in-memory-staff-repository";
import { SequentialTokens } from "../../application/__tests__/fakes/sequential-tokens";
import { NOW, WRITER_ROLE, staffMember } from "../../application/__tests__/fixtures";
import { CookieActorResolver } from "../cookie-actor-resolver";
import { createGetMeHandler, createSignInHandler, createSignOutHandler } from "../auth.routes";

const SITE = "https://khaled.example";
const MEMBER_ID = "0193f2d0-0000-7000-8000-000000000001";

function setUp() {
  const clock = new MovableClock(NOW);
  const staff = new InMemoryStaffRepository().addRole(WRITER_ROLE).add(staffMember({ id: MEMBER_ID }));
  const sessions = new InMemorySessionRepository();
  const tokens = new SequentialTokens();
  const signIn = new SignIn(staff, sessions, new FakePasswordHasher(), tokens, new InMemoryRateLimiter(clock), new RecordingAuditLog(), new SequentialIds(), clock);
  const resolver = new CookieActorResolver(() => new GetCurrentActor(new SessionLoader(staff, sessions, tokens, clock), sessions));
  return {
    sessions,
    signInRoute: createSignInHandler(() => signIn),
    signOutRoute: createSignOutHandler(() => new SignOut(sessions, tokens, clock)),
    meRoute: createGetMeHandler(() => resolver),
    async fullSession(token = "full-token") {
      const session = Session.startPartial({ id: "s-full", userId: MEMBER_ID, tokenHash: `sha256(${token})`, device: null, country: null }, NOW);
      session.upgradeToFull(NOW);
      await sessions.create(session);
      return token;
    },
  };
}

const post = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`${SITE}${path}`, { method: "POST", headers: { Origin: SITE, "Content-Type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });

describe("POST /api/auth/sign-in", () => {
  it("starts sign-in, says the next step and sets a safe session cookie", async () => {
    const { signInRoute } = setUp();

    const response = await signInRoute(post("/api/auth/sign-in", { email: "sara@example.com", password: "Correct-Horse-9" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { next: "verify_two_factor" } });
    const cookie = response.headers.get("Set-Cookie") ?? "";
    expect(cookie).toContain("kn_session=token-1");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("Max-Age=600");
  });

  it("refuses invalid input with field errors", async () => {
    const { signInRoute } = setUp();
    const response = await signInRoute(post("/api/auth/sign-in", { email: "not-an-email", password: "" }));
    expect(response.status).toBe(422);
    expect(Object.keys((await response.json()).error.fieldErrors).sort()).toEqual(["email", "password"]);
  });

  it("answers 401 for wrong details, without a cookie", async () => {
    const { signInRoute } = setUp();
    const response = await signInRoute(post("/api/auth/sign-in", { email: "sara@example.com", password: "wrong" }));
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("INVALID_CREDENTIALS");
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });

  it("refuses a sign-in posted from another site", async () => {
    const { signInRoute } = setUp();
    const response = await signInRoute(post("/api/auth/sign-in", { email: "sara@example.com", password: "Correct-Horse-9" }, { Origin: "https://evil.example" }));
    expect(response.status).toBe(403);
  });

  it("leaves Secure off on plain-http localhost, so local development works", async () => {
    const { signInRoute } = setUp();
    const request = new Request("http://localhost:3000/api/auth/sign-in", {
      method: "POST",
      headers: { Origin: "http://localhost:3000", "Content-Type": "application/json" },
      body: JSON.stringify({ email: "sara@example.com", password: "Correct-Horse-9" }),
    });
    expect((await signInRoute(request)).headers.get("Set-Cookie")).not.toContain("Secure");
  });
});

describe("GET /api/auth/me", () => {
  it("returns the signed-in member without any secret", async () => {
    const { meRoute, fullSession } = setUp();
    const token = await fullSession();

    const response = await meRoute(new Request(`${SITE}/api/auth/me`, { headers: { Cookie: `kn_session=${token}` } }));

    expect(response.status).toBe(200);
    const { data } = await response.json();
    expect(data).toEqual({
      id: MEMBER_ID,
      name: "Sara",
      email: "sara@example.com",
      role: { key: "writer", nameAr: "كاتب", nameEn: "Writer" },
      isOwner: false,
      permissions: ["draft", "editOwn", "media"],
      dashboardLanguage: "ar",
    });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("answers 401 without a session cookie", async () => {
    const { meRoute } = setUp();
    const response = await meRoute(new Request(`${SITE}/api/auth/me`));
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("UNAUTHENTICATED");
  });

  it("answers 403 while sign-in isn't finished", async () => {
    const { meRoute, signInRoute } = setUp();
    await signInRoute(post("/api/auth/sign-in", { email: "sara@example.com", password: "Correct-Horse-9" }));

    const response = await meRoute(new Request(`${SITE}/api/auth/me`, { headers: { Cookie: "kn_session=token-1" } }));

    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("SIGN_IN_NOT_FINISHED");
  });
});

describe("POST /api/auth/sign-out", () => {
  it("ends the session and clears the cookie", async () => {
    const { signOutRoute, meRoute, fullSession } = setUp();
    const token = await fullSession();

    const response = await signOutRoute(post("/api/auth/sign-out", undefined, { Cookie: `kn_session=${token}` }));

    expect(response.status).toBe(204);
    expect(response.headers.get("Set-Cookie")).toContain("Max-Age=0");
    expect((await meRoute(new Request(`${SITE}/api/auth/me`, { headers: { Cookie: `kn_session=${token}` } }))).status).toBe(401);
  });

  it("refuses a sign-out posted from another site", async () => {
    const { signOutRoute } = setUp();
    expect((await signOutRoute(post("/api/auth/sign-out", undefined, { Origin: "https://evil.example" }))).status).toBe(403);
  });
});
