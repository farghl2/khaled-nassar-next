import { buildLlmsTxt } from "../machine-files/llms-txt";
import { buildRobotsTxt } from "../machine-files/robots-txt";
import { buildSitemapIndex, sitemapUrls } from "../machine-files/sitemap-index";
import { aboutProfilePage, homeStructuredData, type PublisherFacts } from "../machine-files/structured-data";

const SITE = "https://example.com";

describe("robots.txt (spec 08 §3.7)", () => {
  it("has a group per crawler, then everyone, each blocking the dashboard and API, then the sitemap", () => {
    const text = buildRobotsTxt({ indexable: true, crawlers: [{ userAgent: "GPTBot", allow: false }, { userAgent: "OAI-SearchBot", allow: true }], sitemapUrl: `${SITE}/sitemap.xml` });
    expect(text).toBe(
      [
        "User-agent: GPTBot\nDisallow: /\nDisallow: /dashboard\nDisallow: /api",
        "User-agent: OAI-SearchBot\nAllow: /\nDisallow: /dashboard\nDisallow: /api",
        "User-agent: *\nAllow: /\nDisallow: /dashboard\nDisallow: /api",
        `Sitemap: ${SITE}/sitemap.xml\n`,
      ].join("\n\n"),
    );
  });

  it("disallows everything when the site mustn't be indexed", () => {
    expect(buildRobotsTxt({ indexable: false, crawlers: [{ userAgent: "GPTBot", allow: true }], sitemapUrl: `${SITE}/sitemap.xml` })).toBe("User-agent: *\nDisallow: /\n");
  });
});

describe("sitemaps (spec 08 §2.10)", () => {
  it("lists the general and News sitemap of each language", () => {
    expect(sitemapUrls(SITE)).toEqual([`${SITE}/ar/sitemap.xml`, `${SITE}/ar/news-sitemap.xml`, `${SITE}/en/sitemap.xml`, `${SITE}/en/news-sitemap.xml`]);
    expect(buildSitemapIndex(SITE)).toContain(`<sitemap><loc>${SITE}/en/news-sitemap.xml</loc></sitemap>`);
    expect(buildSitemapIndex(SITE)).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>\n<sitemapindex /);
  });
});

describe("llms.txt", () => {
  it("is built from fixed inputs", () => {
    expect(
      buildLlmsTxt({
        siteName: "Latest News with Khaled Nassar",
        description: "News and analysis from Kuwait.",
        author: "Khaled Nassar, Kuwaiti journalist",
        statement: "A personal platform expressing the views of its owner",
        sections: [
          { heading: "Read", links: [{ title: "Home", url: `${SITE}/en`, note: "In English" }, { title: "Opinion", url: `${SITE}/en/opinion` }] },
          { heading: "Empty", links: [] },
        ],
      }),
    ).toMatchInlineSnapshot(`
      "# Latest News with Khaled Nassar

      > News and analysis from Kuwait.

      Khaled Nassar, Kuwaiti journalist. A personal platform expressing the views of its owner

      ## Read

      - [Home](https://example.com/en): In English
      - [Opinion](https://example.com/en/opinion)
      "
    `);
  });
});

describe("structured data", () => {
  const facts: PublisherFacts = {
    siteUrl: SITE,
    language: "ar",
    publisherName: "Publisher",
    siteName: "Site",
    logo: null,
    sameAs: ["https://x.com/kn"],
    editorialPolicyUrl: `${SITE}/ar/editorial-policy`,
    correctionsPolicyUrl: null,
    person: { name: "خالد نصار", jobTitle: "صحفي كويتي", description: "", knowsAbout: [], aboutUrl: `${SITE}/ar/about`, image: null },
  };

  it("links the website, the organisation and the person", () => {
    const graph = homeStructuredData({ ...facts, description: "Desc" })["@graph"] as Record<string, unknown>[];
    expect(graph.map((node) => node["@type"])).toEqual(["WebSite", "NewsMediaOrganization", "Person"]);
    expect(graph[1]).toMatchObject({ publishingPrinciples: `${SITE}/ar/editorial-policy`, sameAs: ["https://x.com/kn"], founder: { "@id": `${SITE}/#person` } });
    expect(graph[1]).not.toHaveProperty("logo");
    expect(graph[2]).toMatchObject({ name: "خالد نصار", jobTitle: "صحفي كويتي", worksFor: { "@id": `${SITE}/#publisher` } });
    expect(graph[2]).not.toHaveProperty("description");
  });

  it("makes the About page a ProfilePage about the journalist", () => {
    const page = aboutProfilePage({ ...facts, pageName: "عن خالد نصار" });
    expect(page).toMatchObject({ "@type": "ProfilePage", url: `${SITE}/ar/about`, name: "عن خالد نصار", inLanguage: "ar-KW", mainEntity: { "@type": "Person", "@id": `${SITE}/#person`, jobTitle: "صحفي كويتي" } });
  });
});
