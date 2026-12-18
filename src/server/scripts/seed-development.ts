import "dotenv/config";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { serverEnv } from "@/server/platform/config/server-env";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { SystemClock } from "@/server/platform/clock/system-clock";
import { assertLocalDatabase } from "@/server/platform/testing/local-database-guard";
import { seedDevelopmentTaxonomy } from "@/server/modules/taxonomy/infrastructure/development-seed";
import { PrismaSectionRepository } from "@/server/modules/taxonomy/infrastructure/prisma-section-repository";
import { PrismaTagRepository } from "@/server/modules/taxonomy/infrastructure/prisma-tag-repository";
import { seedDevelopmentStoryFiles } from "@/server/modules/story-files/infrastructure/development-seed";
import { PrismaStoryFileRepository } from "@/server/modules/story-files/infrastructure/prisma-story-file-repository";
import { PrismaTimelineEventRepository } from "@/server/modules/story-files/infrastructure/prisma-timeline-event-repository";
import { seedDevelopmentPages } from "@/server/modules/site-settings/infrastructure/development-seed";
import { PrismaPageRepository, PrismaPageRevisionRepository } from "@/server/modules/site-settings/infrastructure/prisma-page-repositories";
import { seedDevelopmentBriefs } from "@/server/modules/brief/infrastructure/development-seed";
import { PrismaBriefRepository } from "@/server/modules/brief/infrastructure/prisma-brief-repository";
import { seedDevelopmentWorks } from "@/server/modules/works/infrastructure/development-seed";
import { PrismaReviewRepository, PrismaWorkRepository } from "@/server/modules/works/infrastructure/prisma-works-repositories";

/** `pnpm db:seed`: sample data for development and e2e tests. Local databases only; safe to run again. */
async function main(): Promise<void> {
  const url = serverEnv().DATABASE_URL;
  assertLocalDatabase(url);
  const prisma = createPrismaClient(url);
  const ids = new UuidV7Generator();
  const clock = new SystemClock();
  const now = clock.now();
  try {
    const added = await seedDevelopmentTaxonomy(new PrismaSectionRepository(prisma), new PrismaTagRepository(prisma), ids, now);
    console.info(`[seed] sections and tags: ${added} added`);
    // Story files need a creator: the first account (the owner from `pnpm owner:create`).
    const owner = await prisma.appUser.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
    if (owner) {
      const files = await seedDevelopmentStoryFiles(new PrismaStoryFileRepository(prisma), new PrismaTimelineEventRepository(prisma), ids, clock, owner.id);
      console.info(`[seed] story files: ${files} added`);
      const pages = await seedDevelopmentPages(new PrismaPageRepository(prisma), new PrismaPageRevisionRepository(prisma), ids, now, owner.id);
      console.info(`[seed] static pages: ${pages} published`);
      const briefs = await seedDevelopmentBriefs(new PrismaBriefRepository(prisma), ids, clock, owner.id);
      console.info(`[seed] daily briefs: ${briefs} added`);
      const works = await seedDevelopmentWorks(new PrismaWorkRepository(prisma), new PrismaReviewRepository(prisma), ids, clock, owner.id);
      console.info(`[seed] proofreading works: ${works} added`);
    } else {
      console.info("[seed] story files: skipped, create the owner account first");
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("[seed] failed", error);
  process.exit(1);
});
