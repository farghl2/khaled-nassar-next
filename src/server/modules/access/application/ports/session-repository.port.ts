import type { Session } from "../../domain/session";

export interface SessionRepository {
  create(session: Session): Promise<void>;
  findByTokenHash(tokenHash: string): Promise<Session | null>;
  findById(id: string): Promise<Session | null>;
  listActiveForUser(userId: string, now: Date): Promise<Session[]>;
  listAllForUser(userId: string, page: number, pageSize: number): Promise<{ items: Session[]; total: number }>;
  save(session: Session): Promise<void>;
  /** Ends every active session of a person, except one (the device making the change). */
  revokeAllForUser(userId: string, now: Date, exceptSessionId?: string): Promise<void>;
  /** Deletes partial sessions older than partialBefore and revoked/expired full sessions older than fullBefore. */
  cleanExpiredSessions(cutoffs: { partialBefore: Date; fullBefore: Date }): Promise<number>;
}
