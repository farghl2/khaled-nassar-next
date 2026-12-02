import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { Section } from "../../domain/section";
import { Tag } from "../../domain/tag";
import { PrismaSectionRepository } from "../prisma-section-repository";
import { PrismaTagRepository } from "../prisma-tag-repository";

describe("PrismaSectionRepository and PrismaTagRepository (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const sections = new PrismaSectionRepository(prisma);
  const tags = new PrismaTagRepository(prisma);
  const run = ids.newId().slice(-8);
  const sectionIds: string[] = [];
  const tagIds: string[] = [];
  const now = new Date();

  const newSection = (word: string, position: number) => {
    const section = Section.create({
      id: ids.newId(),
      slug: `${word}-${run}`,
      nameAr: `قسم ${word} ${run}`,
      nameEn: `${word} ${run}`,
      menuPosition: position,
      now,
    });
    sectionIds.push(section.props.id);
    return section;
  };

  const newTag = (word: string, nameAr: string) => {
    const tag = Tag.create({ id: ids.newId(), slug: `${word}-${run}`, nameAr: `${nameAr} ${run}`, nameEn: `${word} ${run}`, kind: "organisation", now });
    tagIds.push(tag.props.id);
    return tag;
  };

  afterAll(async () => {
    await prisma.tag.updateMany({ where: { id: { in: tagIds } }, data: { mergedIntoId: null } });
    await prisma.tag.deleteMany({ where: { id: { in: tagIds } } });
    await prisma.section.deleteMany({ where: { id: { in: sectionIds } } });
    await prisma.$disconnect();
  });

  it("saves and finds sections, live ones in menu order", async () => {
    const a = newSection("alpha", 1000);
    const b = newSection("beta", 999);
    await sections.save(a);
    await sections.save(b);

    expect((await sections.findById(a.props.id))?.props.nameArKey).toBe(a.props.nameArKey);
    expect((await sections.findBySlug(b.props.slug))?.props.id).toBe(b.props.id);
    const live = (await sections.findLive()).filter((s) => sectionIds.includes(s.props.id)).map((s) => s.props.id);
    expect(live).toEqual([b.props.id, a.props.id]);
    expect(await sections.nextMenuPosition()).toBeGreaterThan(1000);

    Section.reorder([a, b], [a.props.id, b.props.id], new Date());
    await sections.saveOrder([a, b]);
    expect((await sections.findById(b.props.id))?.props.menuPosition).toBe(2);
  });

  it("keeps a deleted section's slug reserved but frees its name", async () => {
    const gone = newSection("gamma", 50);
    await sections.save(gone);
    gone.markDeleted(new Date());
    await sections.save(gone);

    expect(await sections.slugExists(gone.props.slug)).toBe(true);
    expect(await sections.slugExists(gone.props.slug, gone.props.id)).toBe(false);
    expect(await sections.findLiveIdByNameKey("en", gone.props.nameEnKey)).toBeNull();
    expect((await sections.findLive()).some((s) => s.props.id === gone.props.id)).toBe(false);

    const again = Section.create({ id: ids.newId(), slug: `gamma-two-${run}`, nameAr: gone.props.nameAr, nameEn: gone.props.nameEn, menuPosition: 51, now });
    sectionIds.push(again.props.id);
    await sections.save(again);
    expect(await sections.findLiveIdByNameKey("en", again.props.nameEnKey)).toBe(again.props.id);
    expect(await sections.findLiveIdByNameKey("en", again.props.nameEnKey, again.props.id)).toBeNull();
  });

  it("refuses two live sections with the same name key", async () => {
    const first = newSection("delta", 60);
    await sections.save(first);
    const twin = Section.create({ id: ids.newId(), slug: `delta-twin-${run}`, nameAr: first.props.nameAr, nameEn: `other ${run}`, menuPosition: 61, now });
    sectionIds.push(twin.props.id);

    await expect(sections.save(twin)).rejects.toThrow();
  });

  it("refuses a slug the CHECK constraint doesn't allow", async () => {
    await expect(
      prisma.section.create({
        data: { id: ids.newId(), slug: "Bad Slug", nameAr: "سيء", nameEn: "Bad", nameArKey: "سيء", nameEnKey: `bad ${run}`, menuPosition: 1 },
      }),
    ).rejects.toThrow();
  });

  it("saves tags, finds by ids and slug, and keeps a merged tag's slug reserved", async () => {
    const kept = newTag("ministry-of-information", "وزارة الإعلام");
    const merged = newTag("information-ministry", "الإعلام وزارة");
    await tags.save(kept);
    await tags.save(merged);

    merged.mergeInto(kept, new Date());
    await tags.save(merged);

    const found = await tags.findByIds([kept.props.id, merged.props.id]);
    expect(found.map((t) => t.props.id).sort()).toEqual([kept.props.id, merged.props.id].sort());
    expect((await tags.findById(merged.props.id))?.props.mergedIntoId).toBe(kept.props.id);
    expect((await tags.findBySlug(kept.props.slug))?.props.kind).toBe("organisation");
    expect(await tags.slugExists(merged.props.slug)).toBe(true);
    expect(await tags.findLiveIdByNameKey("ar", merged.props.nameArKey)).toBeNull();
    expect(await tags.findLiveIdByNameKey("ar", kept.props.nameArKey)).toBe(kept.props.id);
  });

  it("lists live tags by name and newest, filters by kind and text, and suggests by word start then similarity", async () => {
    const token = ids.newId().slice(-8);
    const make = (nameEn: string, nameAr: string, slug: string, kind: "topic" | "place") => {
      const tag = Tag.create({ id: ids.newId(), slug: `${slug}-${token}`, nameAr: `${nameAr} ${token}`, nameEn: `${nameEn} ${token}`, kind, now: new Date() });
      tagIds.push(tag.props.id);
      return tag;
    };
    const a = make("Housing", "الإسكان", "housing", "topic");
    const b = make("Youth housing", "إسكان الشباب", "youth-housing", "topic");
    const c = make("Rehousing", "إعادة توطين", "rehousing", "place");
    for (const tag of [a, b, c]) await tags.save(tag);
    const mine = (list: { props: { id: string } }[]) => list.map((t) => t.props.id).filter((id) => [a, b, c].some((t) => t.props.id === id));

    const page = await tags.listLive({ q: token, sort: "name", page: 1, pageSize: 2 });
    expect(page.total).toBe(3);
    expect(mine(page.items)).toEqual([a.props.id, c.props.id]);
    expect(mine((await tags.listLive({ q: token, sort: "newest", page: 1, pageSize: 10 })).items)[0]).toBe(c.props.id);
    expect(mine(await tags.findAllLive({ q: token, kind: "place" }))).toEqual([c.props.id]);

    const suggestions = await tags.suggest("hous", 50, [b.props.id]);
    const byId = new Map(suggestions.map((m) => [m.tag.props.id, m]));
    expect(byId.get(a.props.id)?.startsWord).toBe(true);
    expect(byId.get(c.props.id)?.startsWord).toBe(false);
    expect(byId.has(b.props.id)).toBe(false);

    const typo = await tags.suggest("housng", 50, []);
    expect(typo.some((m) => m.tag.props.id === a.props.id)).toBe(true);
    expect(await tags.suggest("100%_", 5, [])).toEqual([]);
  });
});
