import { COLLECTION_PAGE_SIZE, MAX_COLLECTION_PAGE, TYPE_GROUPS, collectionParams } from "../collection-params";
import { collectionJsonLd, collectionMetadata } from "../collection-seo";

describe("collectionParams (Load more and the type filter, spec 04 §8)", () => {
  it("reads page and type group, defaulting to page 1 and all", () => {
    expect(collectionParams({})).toEqual({ page: 1, group: "all", isFiltered: false });
    expect(collectionParams({ page: "3", type: "views" })).toEqual({ page: 3, group: "views", isFiltered: true });
  });

  it("caps the page and ignores nonsense", () => {
    expect(collectionParams({ page: "999" }).page).toBe(MAX_COLLECTION_PAGE);
    expect(collectionParams({ page: "-2", type: "gossip" })).toEqual({ page: 1, group: "all", isFiltered: false });
    expect(collectionParams({ page: ["2", "3"] }).page).toBe(2);
  });

  it("asks for 10 articles per page, all from the first", () => {
    expect(COLLECTION_PAGE_SIZE).toBe(10);
  });

  it("covers every article type in exactly one group besides all (§2.9 A)", () => {
    const grouped = [...TYPE_GROUPS.news, ...TYPE_GROUPS.views, ...TYPE_GROUPS.indepth].sort();
    expect(grouped).toEqual(["analysis", "breaking", "explainer", "interview", "investigation", "news", "opinion", "report"]);
  });
});

describe("collectionMetadata", () => {
  it("is canonical to the plain page, indexable only without query and with articles", () => {
    const meta = collectionMetadata({ language: "ar", title: "اقتصاد", description: "كل شي", path: "/ar/sections/economy", otherLanguagePath: "/en/sections/economy", indexable: true });
    expect(meta).toMatchObject({
      title: "اقتصاد",
      description: "كل شي",
      alternates: { canonical: "/ar/sections/economy", languages: { ar: "/ar/sections/economy", en: "/en/sections/economy", "x-default": "/ar/sections/economy" } },
      openGraph: { locale: "ar_KW", url: "/ar/sections/economy", title: "اقتصاد", type: "website" },
      robots: { index: true, follow: true },
    });
  });

  it("leaves out the other language when it has no page, and noindexes filtered or empty pages", () => {
    const meta = collectionMetadata({ language: "en", title: "Economy", description: "d", path: "/en/sections/economy", otherLanguagePath: null, indexable: false });
    expect(meta.alternates?.languages).toEqual({ en: "/en/sections/economy" });
    expect(meta.robots).toEqual({ index: false, follow: true });
    expect(meta.openGraph).toMatchObject({ locale: "en_US" });
  });
});

describe("collectionJsonLd", () => {
  it("describes a section as a CollectionPage with breadcrumbs", () => {
    const json = collectionJsonLd({ siteUrl: "https://example.com", language: "en", path: "/en/sections/economy", name: "Economy", description: "d", breadcrumbs: [{ name: "Home", path: "/en" }, { name: "Economy", path: "/en/sections/economy" }] });
    expect(json).toEqual({
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "CollectionPage", "@id": "https://example.com/en/sections/economy", url: "https://example.com/en/sections/economy", name: "Economy", description: "d", inLanguage: "en-US" },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "https://example.com/en" },
            { "@type": "ListItem", position: 2, name: "Economy", item: "https://example.com/en/sections/economy" },
          ],
        },
      ],
    });
  });

  it("adds what a tag is about, by kind, with its Wikidata link", () => {
    const json = collectionJsonLd({ siteUrl: "https://example.com", language: "ar", path: "/ar/tags/kuwait", name: "الكويت", description: "d", breadcrumbs: [], about: { kind: "place", name: "الكويت", wikidataId: "Q817" } });
    expect(json["@graph"][0]).toMatchObject({ inLanguage: "ar-KW", about: { "@type": "Place", name: "الكويت", sameAs: "https://www.wikidata.org/wiki/Q817" } });
    const topic = collectionJsonLd({ siteUrl: "https://example.com", language: "ar", path: "/ar/tags/oil", name: "النفط", description: "d", breadcrumbs: [], about: { kind: "topic", name: "النفط", wikidataId: null } });
    expect(topic["@graph"][0]).toMatchObject({ about: { "@type": "Thing", name: "النفط" } });
    expect(topic["@graph"][0]).not.toHaveProperty("about.sameAs");
  });
});
