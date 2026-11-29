import { MovableClock } from "@/server/platform/testing/fakes";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import { Session } from "../../domain/session";
import { SignInNotFinishedError } from "../../domain/access-errors";
import { GetCurrentActor } from "../get-current-actor.use-case";
import { SessionLoader } from "../session-loader";
import { InMemorySessionRepository } from "./fakes/in-memory-session-repository";
import { InMemoryStaffRepository } from "./fakes/in-memory-staff-repository";
import { SequentialTokens } from "./fakes/sequential-tokens";
import { NOW, OWNER_ROLE, WRITER_ROLE, staffMember } from "./fixtures";

const DAY = 24 * 60 * 60_000;

async function setUp({ level = "full" as "full" | "partial", member = staffMember() } = {}) {
  const clock = new MovableClock(NOW);
  const staff = new InMemoryStaffRepository().addRole(WRITER_ROLE).addRole(OWNER_ROLE).add(member);
  const sessions = new InMemorySessionRepository();
  const session = Session.startPartial({ id: "session-1", userId: member.id, tokenHash: "sha256(the-token)", device: null, country: null }, NOW);
  if (level === "full") session.upgradeToFull(NOW);
  await sessions.create(session);
  return { getActor: new GetCurrentActor(new SessionLoader(staff, sessions, new SequentialTokens(), clock), sessions), staff, sessions, clock };
}

describe("GetCurrentActor", () => {
  it("returns the signed-in member with their role's permissions", async () => {
    const { getActor } = await setUp();

    const { actor, sessionId } = await getActor.execute("the-token");

    expect(actor).toMatchObject({ id: "user-sara", name: "Sara", roleKey: "writer", isOwner: false, dashboardLanguage: "ar", roleName: { ar: "كاتب", en: "Writer" } });
    expect([...actor.permissions]).toEqual(["draft", "editOwn", "media"]);
    expect(sessionId).toBe("session-1");
  });

  it("knows the owner", async () => {
    const { getActor } = await setUp({ member: staffMember({ roleId: OWNER_ROLE.id }) });
    expect((await getActor.execute("the-token")).actor.isOwner).toBe(true);
  });

  it.each([null, "", "unknown-token"])("refuses a missing or unknown token (%s)", async (token) => {
    const { getActor } = await setUp();
    await expect(getActor.execute(token)).rejects.toThrow(UnauthenticatedError);
  });

  it("refuses an expired session", async () => {
    const { getActor, clock } = await setUp();
    clock.advance(8 * DAY);
    await expect(getActor.execute("the-token")).rejects.toThrow(UnauthenticatedError);
  });

  it("refuses a partial session unless the route allows it", async () => {
    const { getActor } = await setUp({ level: "partial" });
    await expect(getActor.execute("the-token")).rejects.toThrow(SignInNotFinishedError);
    await expect(getActor.execute("the-token", { allowPartial: true })).resolves.toMatchObject({ actor: { id: "user-sara" } });
  });

  it("signs out a member who was suspended since signing in", async () => {
    const { getActor, sessions } = await setUp({ member: staffMember({ status: "suspended" }) });
    await expect(getActor.execute("the-token")).rejects.toThrow(UnauthenticatedError);
    expect(sessions.only().props.revokedAt).toEqual(NOW);
  });

  it("updates last seen at most every 5 minutes", async () => {
    const { getActor, sessions, clock } = await setUp();
    await getActor.execute("the-token");
    expect(sessions.saves).toBe(0);
    clock.advance(5 * 60_000);
    await getActor.execute("the-token");
    expect(sessions.saves).toBe(1);
  });
});
