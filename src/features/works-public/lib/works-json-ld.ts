import type { PublicWorkDto } from "@/shared/contracts/works.contract";

const IN_LANGUAGE = { ar: "ar-KW", en: "en-US" } as const;

/**
 * CollectionPage of the works page with each shown book as a Book (spec 10 §8, T-AI-02). The journalist is
 * the editor or a contributor, by the kinds of work; `personId` is the site's Person node.
 */
export function worksJsonLd(input: { siteUrl: string; language: "ar" | "en"; name: string; works: readonly PublicWorkDto[]; personId: string }) {
  const url = new URL(`/${input.language}/works`, input.siteUrl).toString();
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": url,
    url,
    name: input.name,
    inLanguage: IN_LANGUAGE[input.language],
    mainEntity: {
      "@type": "ItemList",
      itemListElement: input.works.map((work, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "Book",
          "@id": `${url}#work-${work.id}`,
          name: work.title.text,
          author: { "@type": "Person", name: work.author.text },
          inLanguage: IN_LANGUAGE[work.bookLanguage],
          datePublished: String(work.year),
          ...(work.publisher ? { publisher: { "@type": "Organization", name: work.publisher.text } } : {}),
          ...(work.pages ? { numberOfPages: work.pages } : {}),
          ...(work.cover ? { image: work.cover.url } : {}),
          ...(work.link ? { sameAs: work.link } : {}),
          ...(work.roles.includes("editor") ? { editor: { "@id": input.personId } } : {}),
          ...(work.roles.includes("contributor") ? { contributor: { "@id": input.personId } } : {}),
        },
      })),
    },
  } as const;
}
