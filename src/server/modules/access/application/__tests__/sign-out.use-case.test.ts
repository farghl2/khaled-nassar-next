import { MovableClock } from "@/server/platform/testing/fakes";
import { Session } from "../../domain/session";
import { SignOut } from "../sign-out.use-case";
import { InMemorySessionRepository } from "./fakes/in-memory-session-repository";
import { SequentialTokens } from "./fakes/sequential-tokens";
import { NOW } from "./fixtures";

describe("SignOut", () => {
  it("ends the session of the token", async () => {
    const sessions = new InMemorySessionRepository();
    await sessions.create(Session.startPartial({ id: "s1", userId: "u1", tokenHash: "sha256(t)", device: null, country: null }, NOW));

    await new SignOut(sessions, new SequentialTokens(), new MovableClock(NOW)).execute("t");

    expect(sessions.only().props.revokedAt).toEqual(NOW);
  });

  it("does nothing for a missing or unknown token", async () => {
    const sessions = new InMemorySessionRepository();
    const signOut = new SignOut(sessions, new SequentialTokens(), new MovableClock(NOW));
    await expect(signOut.execute(null)).resolves.toBeUndefined();
    await expect(signOut.execute("unknown")).resolves.toBeUndefined();
  });
});
