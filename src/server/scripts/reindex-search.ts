import "dotenv/config";
import { ArticlesForSearch, ArticlesForStoryFiles } from "@/server/modules/articles";
import { PrismaArticleRepository } from "@/server/modules/articles/infrastructure/prisma-article-repository";
import { IndexSearchDocument, PostgresSearchIndex, ReindexSearch, type SearchableContentSource } from "@/server/modules/search";
import { StoryFilesForSearch } from "@/server/modules/story-files";
import { StoryFileReader } from "@/server/modules/story-files/application/story-file-reader";
import { PrismaKeyQuestionRepository } from "@/server/modules/story-files/infrastructure/prisma-key-question-repository";
import { PrismaStoryFileChangeFeed } from "@/server/modules/story-files/infrastructure/prisma-story-file-change-feed";
import { PrismaStoryFileRepository } from "@/server/modules/story-files/infrastructure/prisma-story-file-repository";
import { PrismaTimelineEventRepository } from "@/server/modules/story-files/infrastructure/prisma-timeline-event-repository";
import { serverEnv } from "@/server/platform/config/server-env";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";

/**
 * `pnpm search:reindex` (spec 09 §2.12): re-indexes every public article and story file, and removes
 * documents whose item is no longer public. Run it after the first deploy of search, and after a change
 * to the search normaliser. `--check` re-indexes only what is missing or stale, like the nightly job.
 * Wired here like the composition root, because scripts run outside Next.js.
 */
async function main(): Promise<void> {
  const mode = process.argv.includes("--check") ? "check" : "full";
  const prisma = createPrismaClient(serverEnv().DATABASE_URL);
  try {
    const articles = new ArticlesForSearch(prisma);
    const files = new StoryFilesForSearch(
      new PrismaStoryFileRepository(prisma),
      new StoryFileReader(new PrismaTimelineEventRepository(prisma), new ArticlesForStoryFiles(new PrismaArticleRepository(prisma))),
      new PrismaKeyQuestionRepository(prisma),
      new PrismaStoryFileChangeFeed(prisma),
    );
    const sources: SearchableContentSource[] = [
      { kind: "article", changedSince: (since, limit) => articles.changedSince(since, limit), get: (id, language) => articles.get(id, language), listPublic: (language, after, limit) => articles.listPublic(language, after, limit) },
      { kind: "story_file", changedSince: (since, limit) => files.changedSince(since, limit), get: (id, language) => files.get(id, language), listPublic: (language, after, limit) => files.listPublic(language, after, limit) },
    ];
    const index = new PostgresSearchIndex(prisma);
    const counts = await new ReindexSearch(sources, index, new IndexSearchDocument(sources, index, new UuidV7Generator())).execute({ mode });
    console.info(`[search] ${mode} re-index: ${counts.indexed} indexed, ${counts.removed} removed, ${counts.failed} failed`);
    if (counts.failed > 0) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("[search] re-index failed", error);
  process.exit(1);
});
