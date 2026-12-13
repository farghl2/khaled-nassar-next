import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import { HomePin, type Language } from "../domain/home-pin";
import type { HomePinRepository } from "../domain/home-pin-repository";

type HomePinRow = { language: Language; articleId: string; pinnedUntil: Date | null; pinnedById: string | null; createdAt: Date };

const toDomain = (row: HomePinRow) =>
  new HomePin({ language: row.language, articleId: row.articleId, pinnedUntil: row.pinnedUntil, pinnedBy: row.pinnedById, createdAt: row.createdAt });

/**
 * `home_pin` (ERD Area 4), created by spec 08's migration. Its read-only adapter there is replaced by this
 * one (spec 06 §4.3). The language is the key, so setting a pin replaces the language's row.
 */
export class PrismaHomePinRepository implements HomePinRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async current(language: Language): Promise<HomePin | null> {
    const row = await this.db.homePin.findUnique({ where: { language } });
    return row ? toDomain(row) : null;
  }

  async set(pin: HomePin): Promise<void> {
    const p = pin.props;
    const data = { articleId: p.articleId, pinnedUntil: p.pinnedUntil, pinnedById: p.pinnedBy, createdAt: p.createdAt };
    await this.db.homePin.upsert({ where: { language: p.language }, create: { language: p.language, ...data }, update: data });
  }

  async remove(language: Language): Promise<HomePin | null> {
    const row = await this.db.homePin.findUnique({ where: { language } });
    if (!row) return null;
    // deleteMany: no error if someone else removed it between the two statements.
    await this.db.homePin.deleteMany({ where: { language } });
    return toDomain(row);
  }
}
