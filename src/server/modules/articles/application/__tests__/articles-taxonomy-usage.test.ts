import { beforeEach, describe, expect, it } from "vitest";
import { RecordingAuditLog } from "@/server/platform/testing/fakes";
import { Article } from "../../domain/article";
import { ArticlesTaxonomyUsage } from "../articles-taxonomy-usage";
import { InMemoryArticleRepository } from "./fakes/in-memory-articles";

const now = new Date("2026-12-02T10:00:00Z");

function article(id: string, sectionId: string, tagIds: string[], publish: ("ar" | "en")[] = []) {
  const item = Article.create({ id, translationId: `${id}-ar`, language: "ar", createdBy: "u-1", sectionId, now });
  item.updateSettings({ tagIds }, now);
  if (publish.includes("en")) item.addTranslation({ id: `${id}-en`, language: "en", createdBy: "u-1", now });
  for (const language of publish) item.translation(language).publish({ revisionId: `${id}-r-${language}`, publisherId: "u-1", now });
  return item;
}

describe("ArticlesTaxonomyUsage (spec 04 §2.12)", () => {
  let repo: InMemoryArticleRepository;
  let audit: RecordingAuditLog;
  let usage: ArticlesTaxonomyUsage;

  beforeEach(async () => {
    repo = new InMemoryArticleRepository();
    audit = new RecordingAuditLog();
    usage = new ArticlesTaxonomyUsage(repo, audit, () => "owner");
    await repo.save(article("a1", "s-1", ["t-1", "t-2"], ["ar", "en"]));
    await repo.save(article("a2", "s-1", ["t-2"]));
    const archived = article("a3", "s-2", ["t-1"], ["ar"]);
    archived.archive(now);
    await repo.save(archived);
  });

  it("counts every article and the published translations per language", async () => {
    expect(await usage.sectionUsage("s-1")).toEqual({ total: 2, published: { ar: 1, en: 1 } });
    expect(await usage.sectionUsage("s-9")).toEqual({ total: 0, published: { ar: 0, en: 0 } });
    expect((await usage.sectionUsageAll()).get("s-2")).toEqual({ total: 1, published: { ar: 0, en: 0 } });
    expect((await usage.tagUsage(["t-1", "t-2"])).get("t-2")).toEqual({ total: 2, published: { ar: 1, en: 1 } });
    expect((await usage.lastPublishedAt("tag", "ar")).get("t-1")).toEqual(now);
  });

  it("moves tag links without duplicates and records one audit entry per article", async () => {
    expect(await usage.moveTagLinks({ fromTagId: "t-1", toTagId: "t-2" })).toEqual({ articleIds: ["a1", "a3"] });
    expect((await repo.findById("a1"))?.props.tagIds).toEqual(["t-2"]);
    expect(audit.entries).toHaveLength(2);
    expect(audit.entries[0]).toMatchObject({ actorId: "owner", action: "article_taxonomy_changed", entityId: "a1" });
  });

  it("removes tag links and moves section articles", async () => {
    expect(await usage.removeTagLinks({ tagId: "t-2" })).toEqual({ articleIds: ["a1", "a2"] });
    expect(await usage.moveSectionArticles({ fromSectionId: "s-1", toSectionId: "s-2" })).toEqual({ articleIds: ["a1", "a2"] });
    expect((await repo.findById("a2"))?.props.sectionId).toBe("s-2");
    expect(audit.actions()).toEqual(Array(4).fill("article_taxonomy_changed"));
  });

  it("records system actions with no actor by default", async () => {
    const systemUsage = new ArticlesTaxonomyUsage(repo, audit);
    await systemUsage.removeTagLinks({ tagId: "t-1" });
    expect(audit.entries[0]?.actorId).toBeNull();
  });
});
