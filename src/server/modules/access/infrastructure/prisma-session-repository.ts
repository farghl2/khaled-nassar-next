import type { PrismaClient } from "@/server/platform/database/prisma-client";
import type { UserSession } from "@/server/platform/database/generated/client";
import { Session } from "../domain/session";
import type { SessionRepository } from "../application/ports/session-repository.port";

function toDomain(row: UserSession): Session {
  return new Session({
    id: row.id,
    userId: row.userId,
    tokenHash: row.tokenHash,
    level: row.level,
    device: row.device,
    country: row.country,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    lastSeenAt: row.lastSeenAt,
    revokedAt: row.revokedAt,
    failedCodeCount: row.failedCodeCount,
  });
}

export class PrismaSessionRepository implements SessionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(session: Session): Promise<void> {
    const p = session.props;
    await this.prisma.userSession.create({
      data: {
        id: p.id,
        userId: p.userId,
        tokenHash: p.tokenHash,
        level: p.level,
        device: p.device,
        country: p.country,
        createdAt: p.createdAt,
        expiresAt: p.expiresAt,
        lastSeenAt: p.lastSeenAt,
        revokedAt: p.revokedAt,
        failedCodeCount: p.failedCodeCount,
      },
    });
  }

  async findByTokenHash(tokenHash: string): Promise<Session | null> {
    const row = await this.prisma.userSession.findUnique({ where: { tokenHash } });
    return row ? toDomain(row) : null;
  }

  async findById(id: string): Promise<Session | null> {
    const row = await this.prisma.userSession.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async listActiveForUser(userId: string, now: Date): Promise<Session[]> {
    const rows = await this.prisma.userSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now }, level: "full" },
      orderBy: { lastSeenAt: "desc" },
    });
    return rows.map(toDomain);
  }

  async listAllForUser(userId: string, page: number, pageSize: number): Promise<{ items: Session[]; total: number }> {
    const where = { userId };
    const [rows, total] = await Promise.all([
      this.prisma.userSession.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.userSession.count({ where }),
    ]);
    return { items: rows.map(toDomain), total };
  }

  async revokeAllForUser(userId: string, now: Date, exceptSessionId?: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { userId, revokedAt: null, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
      data: { revokedAt: now },
    });
  }

  async cleanExpiredSessions({ partialBefore, fullBefore }: { partialBefore: Date; fullBefore: Date }): Promise<number> {
    const { count } = await this.prisma.userSession.deleteMany({
      where: {
        OR: [
          { level: "partial", createdAt: { lt: partialBefore } },
          { level: "full", OR: [{ revokedAt: { lt: fullBefore } }, { expiresAt: { lt: fullBefore } }] },
        ],
      },
    });
    return count;
  }

  async save(session: Session): Promise<void> {
    const p = session.props;
    await this.prisma.userSession.update({
      where: { id: p.id },
      data: { level: p.level, expiresAt: p.expiresAt, lastSeenAt: p.lastSeenAt, revokedAt: p.revokedAt, failedCodeCount: p.failedCodeCount },
    });
  }
}
