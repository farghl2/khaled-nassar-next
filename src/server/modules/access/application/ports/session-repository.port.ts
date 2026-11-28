import type { Session } from "../../domain/session";

export interface SessionRepository {
  create(session: Session): Promise<void>;
  findByTokenHash(tokenHash: string): Promise<Session | null>;
  save(session: Session): Promise<void>;
  /** Ends every active session of a person, except one (the device making the change). */
  revokeAllForUser(userId: string, now: Date, exceptSessionId?: string): Promise<void>;
}
