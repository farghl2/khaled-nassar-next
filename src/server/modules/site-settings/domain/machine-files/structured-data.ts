type Language = "ar" | "en";

const IN_LANGUAGE: Record<Language, string> = { ar: "ar-KW", en: "en-US" };

export type PublisherFacts = {
  siteUrl: string;
  language: Language;
  publisherName: string;
  siteName: string;
  /** Absolute URL; null: no logo yet (the letter mark isn't an image). */
  logo: { url: string; width: number; height: number } | null;
  /** Social accounts (shown or not) and the extra links. */
  sameAs: readonly string[];
  /** Editorial page URL, once published (slice 7). */
  editorialPolicyUrl: string | null;
  correctionsPolicyUrl: string | null;
  person: { name: string; jobTitle: string; description: string; knowsAbout: readonly string[]; aboutUrl: string; image: string | null };
};

const organisationId = (siteUrl: string) => new URL("/#publisher", siteUrl).toString();
const personId = (siteUrl: string) => new URL("/#person", siteUrl).toString();

/** `NewsMediaOrganization` with its policy links (T-AI-02, spec 08 §4 GetPublisherProfile). */
export function newsMediaOrganization(facts: PublisherFacts): Record<string, unknown> {
  return {
    "@type": "NewsMediaOrganization",
    "@id": organisationId(facts.siteUrl),
    name: facts.publisherName,
    url: new URL(`/${facts.language}`, facts.siteUrl).toString(),
    ...(facts.logo ? { logo: { "@type": "ImageObject", url: facts.logo.url, width: facts.logo.width, height: facts.logo.height } } : {}),
    ...(facts.sameAs.length > 0 ? { sameAs: [...facts.sameAs] } : {}),
    ...(facts.editorialPolicyUrl ? { publishingPrinciples: facts.editorialPolicyUrl, ethicsPolicy: facts.editorialPolicyUrl } : {}),
    ...(facts.correctionsPolicyUrl ? { correctionsPolicy: facts.correctionsPolicyUrl } : {}),
    founder: { "@id": personId(facts.siteUrl) },
  };
}

/** The journalist as `Person`, linked from articles and the About page. */
export function journalistPerson(facts: PublisherFacts): Record<string, unknown> {
  const { person } = facts;
  return {
    "@type": "Person",
    "@id": personId(facts.siteUrl),
    name: person.name,
    jobTitle: person.jobTitle,
    ...(person.description ? { description: person.description } : {}),
    ...(person.knowsAbout.length > 0 ? { knowsAbout: [...person.knowsAbout] } : {}),
    url: person.aboutUrl,
    ...(person.image ? { image: person.image } : {}),
    ...(facts.sameAs.length > 0 ? { sameAs: [...facts.sameAs] } : {}),
    worksFor: { "@id": organisationId(facts.siteUrl) },
  };
}

/** The About page: a `ProfilePage` whose main entity is the journalist (spec 08 §8.3). */
export function aboutProfilePage(facts: PublisherFacts & { pageName: string }): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: facts.person.aboutUrl,
    name: facts.pageName,
    inLanguage: IN_LANGUAGE[facts.language],
    isPartOf: { "@id": `${new URL(`/${facts.language}`, facts.siteUrl).toString()}#website` },
    mainEntity: journalistPerson(facts),
  };
}

/** The home page's `WebSite` + `NewsMediaOrganization` + `Person` graph. */
export function homeStructuredData(facts: PublisherFacts & { description: string }): Record<string, unknown> {
  const url = new URL(`/${facts.language}`, facts.siteUrl).toString();
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": `${url}#website`, url, name: facts.siteName, description: facts.description, inLanguage: IN_LANGUAGE[facts.language], publisher: { "@id": organisationId(facts.siteUrl) } },
      newsMediaOrganization(facts),
      journalistPerson(facts),
    ],
  };
}
