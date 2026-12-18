import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import type { SearchableItem } from "../../domain/search-document";
import { parseSearchTerm } from "../../domain/search-term";
import { IndexSearchDocument } from "../../application/index-search-document.use-case";
import { StubContentSource } from "../../application/__tests__/fakes/in-memory-search";
import { PostgresSearchIndex, tsQueryText } from "../postgres-search-index";

describe("PostgresSearchIndex (PostgreSQL, ADR 010)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const index = new PostgresSearchIndex(prisma);
  const source = new StubContentSource("article");
  const indexer = new IndexSearchDocument([source], index, ids);
  /** Every fixture is in this run's own section, so other rows never change the answers. */
  const section = ids.newId();
  const made: string[] = [];

  const publish = async (overrides: Partial<SearchableItem>) => {
    const item: SearchableItem = {
      sourceId: ids.newId(),
      language: "ar",
      title: "",
      summary: "",
      bodyText: "",
      sectionId: section,
      articleType: "news",
      tagNames: [],
      publishedAt: new Date("2026-12-01T10:00:00Z"),
      path: "/ar/articles/x",
      imageMediaId: null,
      updatedAt: new Date("2026-12-01T10:00:00Z"),
      ...overrides,
    };
    source.publish(item);
    await indexer.execute({ kind: "article", sourceId: item.sourceId, language: item.language });
    made.push(item.sourceId);
    return item;
  };
  const find = async (q: string, language: "ar" | "en" = "ar", extra: { articleType?: string; since?: Date } = {}) =>
    (await index.search({ words: parseSearchTerm(q).words, language, sectionId: section, page: 1, pageSize: 20, ...extra })).items.map((hit) => hit.title);

  let media: SearchableItem;
  let school: SearchableItem;
  let knet: SearchableItem;

  beforeAll(async () => {
    media = await publish({ title: "الإعلام في الكويت", publishedAt: new Date("2026-12-10T10:00:00Z") });
    school = await publish({ title: "افتتاح مدرسة جديدة", summary: "وزارة التربية", articleType: "report" });
    knet = await publish({ title: "الدفع الإلكتروني", bodyText: "خدمة KNET تتوقف ساعتين" });
    await publish({ title: "خبر عن الصحافة", bodyText: "دور الإعلام اليوم", publishedAt: new Date("2026-12-15T10:00:00Z") });
    await publish({ title: "مشاريع الإسكان الجديدة" });
    await publish({ title: "Housing plans for 2027", language: "en", path: "/en/articles/housing" });
  });

  afterAll(async () => {
    await prisma.searchDocument.deleteMany({ where: { sourceId: { in: made } } });
    await prisma.$disconnect();
  });

  it("builds only safe tsquery text", () => {
    expect(tsQueryText(["a'b", "c|d", "e"])).toBe("ab & cd & e:*");
  });

  it("finds الإعلام when the reader types الاعلام, title matches first", async () => {
    expect(await find("الاعلام")).toEqual([media.title, "خبر عن الصحافة"]);
  });

  it("finds مدرسة when the reader types مدرسه", async () => {
    expect(await find("مدرسه")).toEqual([school.title]);
  });

  it("finds Housing when the reader types houses (English stemming)", async () => {
    expect(await find("houses", "en")).toEqual(["Housing plans for 2027"]);
  });

  it("finds an Arabic article that mentions KNET", async () => {
    expect(await find("knet")).toEqual([knet.title]);
  });

  it("filters by type and date", async () => {
    expect(await find("مدرسه", "ar", { articleType: "news" })).toEqual([]);
    expect(await find("الاعلام", "ar", { since: new Date("2026-12-12T00:00:00Z") })).toEqual(["خبر عن الصحافة"]);
  });

  it("offers a close title for a misspelt word", async () => {
    expect(await find("اسكن")).toEqual([]);
    const close = await index.closeMatches({ text: parseSearchTerm("اسكن").normalized, language: "ar", sectionId: section, limit: 5 });
    expect(close.map((hit) => hit.title)).toContain("مشاريع الإسكان الجديدة");
  });

  it("removes a document, and keeps a watermark per source", async () => {
    expect(await index.remove("article", school.sourceId)).toBe(1);
    expect(await find("مدرسه")).toEqual([]);
    const at = new Date("2026-12-18T10:00:00Z");
    await index.saveWatermark("brief", at, at);
    expect(await index.watermark("brief")).toEqual(at);
    await prisma.searchSyncState.delete({ where: { source: "brief" } });
  });
});
