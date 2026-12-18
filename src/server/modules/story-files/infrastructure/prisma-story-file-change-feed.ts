import type { PrismaClient } from "@/server/platform/database/prisma-client";
import type { StoryFileChangeFeed } from "../application/story-files-for-search";

/** When each story file last changed: the file row, its key questions or its timeline (spec 09 §2.12). */
export class PrismaStoryFileChangeFeed implements StoryFileChangeFeed {
  constructor(private readonly prisma: PrismaClient) {}

  async changedSince(since: Date, limit: number): Promise<{ sourceId: string; changedAt: Date }[]> {
    return this.prisma.$queryRaw<{ sourceId: string; changedAt: Date }[]>`
      SELECT f."id"::text AS "sourceId",
        greatest(f."updated_at", (SELECT max(q."updated_at") FROM "key_question" q WHERE q."story_file_id" = f."id"),
          (SELECT max(e."updated_at") FROM "timeline_event" e WHERE e."story_file_id" = f."id")) AS "changedAt"
      FROM "story_file" f
      WHERE greatest(f."updated_at", (SELECT max(q."updated_at") FROM "key_question" q WHERE q."story_file_id" = f."id"),
          (SELECT max(e."updated_at") FROM "timeline_event" e WHERE e."story_file_id" = f."id")) > ${since}
      ORDER BY 2, 1
      LIMIT ${limit}`;
  }
}
