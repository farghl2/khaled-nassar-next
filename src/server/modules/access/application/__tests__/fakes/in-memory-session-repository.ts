import { Session } from "../../../domain/session";
import type { SessionRepository } from "../../ports/session-repository.port";

export class InMemorySessionRepository implements SessionRepository {
  sessions = new Map<string, Session>();
  saves = 0;

  async create(session: Session): Promise<void> {
    this.sessions.set(session.id, new Session({ ...session.props }));
  }

  async findByTokenHash(tokenHash: string): Promise<Session | null> {
    const found = [...this.sessions.values()].find((session) => session.props.tokenHash === tokenHash);
    return found ? new Session({ ...found.props }) : null;
  }

  async findById(id: string): Promise<Session | null> {
    const found = this.sessions.get(id);
    return found ? new Session({ ...found.props }) : null;
  }

  async listActiveForUser(userId: string, now: Date): Promise<Session[]> {
    return [...this.sessions.values()]
      .filter((s) => s.props.userId === userId && s.props.level === "full" && s.isActive(now))
      .sort((a, b) => b.props.lastSeenAt.getTime() - a.props.lastSeenAt.getTime())
      .map((s) => new Session({ ...s.props }));
  }

  async listAllForUser(userId: string, page: number, pageSize: number): Promise<{ items: Session[]; total: number }> {
    const matching = [...this.sessions.values()]
      .filter((s) => s.props.userId === userId)
      .sort((a, b) => b.props.createdAt.getTime() - a.props.createdAt.getTime());
    const offset = (page - 1) * pageSize;
    return {
      items: matching.slice(offset, offset + pageSize).map((s) => new Session({ ...s.props })),
      total: matching.length,
    };
  }

  async save(session: Session): Promise<void> {
    this.saves += 1;
    this.sessions.set(session.id, new Session({ ...session.props }));
  }

  async revokeAllForUser(userId: string, now: Date, exceptSessionId?: string): Promise<void> {
    for (const session of this.sessions.values()) {
      if (session.props.userId === userId && session.id !== exceptSessionId) session.revoke(now);
    }
  }

  async cleanExpiredSessions({ partialBefore, fullBefore }: { partialBefore: Date; fullBefore: Date }): Promise<number> {
    let deleted = 0;
    for (const [id, session] of this.sessions.entries()) {
      const p = session.props;
      const stalePartial = p.level === "partial" && p.createdAt < partialBefore;
      const staleFull = p.level === "full" && ((p.revokedAt !== null && p.revokedAt < fullBefore) || p.expiresAt < fullBefore);
      if (stalePartial || staleFull) {
        this.sessions.delete(id);
        deleted += 1;
      }
    }
    return deleted;
  }

  only(): Session {
    const all = [...this.sessions.values()];
    if (all.length !== 1) throw new Error(`Expected one session, found ${all.length}`);
    return all[0]!;
  }
}
