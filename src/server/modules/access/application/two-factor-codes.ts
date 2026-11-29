import { InvalidTwoFactorCodeError, TooManyCodesError } from "../domain/access-errors";
import type { Session } from "../domain/session";
import type { SessionRepository } from "./ports/session-repository.port";

/** A wrong code counts against the session; the fifth ends it. Shared by set-up and sign-in. */
export async function refuseWrongCode(session: Session, sessions: SessionRepository, now: Date): Promise<never> {
  const { revoked } = session.recordWrongCode(now);
  await sessions.save(session);
  throw revoked ? new TooManyCodesError() : new InvalidTwoFactorCodeError();
}
