import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Spec 08 §11: "the database isn't queried for settings on a cached page view". Public pages read settings
 * only through the loaders in `src/server/composition/public-*.ts`; each loader is a `"use cache"` function
 * with tags, so a page view is served from the cache and a save refreshes exactly the tags it names (§3.6).
 * Next.js runs those directives only in a build, so this test checks the source: every loader caches, the
 * frame carries the right tags, and the public frame and layout never reach the use cases directly.
 */

const ROOT = join(__dirname, "..", "..", "..", "..");
const COMPOSITION = join(ROOT, "src", "server", "composition");

/**
 * Loaders that need no cache of their own: the sitemap index only combines cached loaders, and the story
 * files', briefs' and works' sitemap entries (specs 05, 06, 10) are read by a sitemap request, never by a page view.
 */
const COMBINES_CACHED_LOADERS = new Set(["loadSitemapIndex", "loadStoryFileSitemapEntries", "loadBriefSitemapEntries", "loadLiveSitemapEntries", "loadWorksSitemapEntries"]);

type Loader = { file: string; name: string; body: string };

function publicLoaders(): Loader[] {
  return readdirSync(COMPOSITION)
    .filter((file) => file.startsWith("public-") && file.endsWith(".ts"))
    .flatMap((file) => {
      const source = readFileSync(join(COMPOSITION, file), "utf8");
      const parts = source.split(/^export async function /m).slice(1);
      return parts.map((part) => ({ file, name: part.slice(0, part.indexOf("(")), body: part.slice(0, part.search(/^}/m)) }));
    });
}

const loader = (name: string) => {
  const found = publicLoaders().find((item) => item.name === name);
  if (!found) throw new Error(`No loader ${name}`);
  return found;
};

const tagsOf = (body: string) => [...body.matchAll(/CACHE_TAGS\.settings\("([a-z_]+)"\)/g)].map((match) => match[1]);

describe("public loaders read through the cache", () => {
  it("finds the loaders", () => {
    expect(publicLoaders().length).toBeGreaterThan(10);
  });

  it.each(publicLoaders().filter((item) => !COMBINES_CACHED_LOADERS.has(item.name)).map((item) => [`${item.file} › ${item.name}`, item]))(
    "%s is a tagged \"use cache\" function",
    (_label, item) => {
      const statements = item.body.slice(item.body.indexOf("{") + 1).trim();
      expect(statements.startsWith('"use cache";')).toBe(true);
      expect(item.body).toContain("cacheTag(");
    },
  );

  it("the frame is refreshed by a menu save and not by a home save; the home layout the other way round", () => {
    const frame = tagsOf(loader("loadSiteFrame").body);
    expect(frame).toEqual(expect.arrayContaining(["identity", "menu", "social", "integrations"]));
    expect(frame).not.toContain("home");
    expect(tagsOf(loader("loadHomeLayout").body)).toEqual(["home"]);
  });

  it("the brief pages follow the brief lists of their language and the brief time setting (spec 06 §7)", () => {
    const page = loader("loadPublicBrief").body;
    expect(page).toContain("CACHE_TAGS.briefs(language)");
    expect(tagsOf(page)).toEqual(["brief"]);
    expect(loader("loadHomeBrief").body).toContain("CACHE_TAGS.briefs(language)");
    expect(loader("loadBriefArchive").body).toContain("CACHE_TAGS.briefs(language)");
  });

  it("robots.txt follows the seo and AI crawler settings", () => {
    expect(tagsOf(loader("loadRobotsTxt").body)).toEqual(expect.arrayContaining(["seo", "ai_crawlers"]));
  });

  it("the public layout and the frame read settings only through the cached loaders", () => {
    const files = [
      join(ROOT, "app", "(site)", "[language]", "layout.tsx"),
      ...readdirSync(join(ROOT, "src", "app", "layouts", "site-frame"))
        .filter((file) => /\.tsx?$/.test(file))
        .map((file) => join(ROOT, "src", "app", "layouts", "site-frame", file)),
    ];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/composition\/composition-root|useCases\./);
    }
  });
});
