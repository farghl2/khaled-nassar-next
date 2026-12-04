import type { PublicStoryFileView } from "@/shared/contracts/public-story-files.contract";

type Language = "ar" | "en";
const IN_LANGUAGE: Record<Language, string> = { ar: "ar-KW", en: "en-US" };

/** CollectionPage + BreadcrumbList for a story file (spec 05 §8, T-AI-02). */
export function storyFileJsonLd(input: { siteUrl: string; language: Language; file: PublicStoryFileView; breadcrumbs: { name: string; path: string }[] }) {
  const url = new URL(`/${input.language}/files/${input.file.slug}`, input.siteUrl).toString();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": url,
        url,
        name: input.file.name,
        description: input.file.description ?? input.file.where,
        inLanguage: IN_LANGUAGE[input.language],
        ...(input.file.updates.lastUpdatedAt ? { dateModified: input.file.updates.lastUpdatedAt } : {}),
        ...(input.file.image ? { image: input.file.image.url } : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: input.breadcrumbs.map((crumb, index) => ({ "@type": "ListItem", position: index + 1, name: crumb.name, item: new URL(crumb.path, input.siteUrl).toString() })),
      },
    ],
  } as const;
}

/** FAQPage for the key questions shown in the language (spec 05 §8). Null when there are none. */
export function keyQuestionsJsonLd(questions: PublicStoryFileView["questions"]) {
  if (questions.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map((question) => ({ "@type": "Question", name: question.question, acceptedAnswer: { "@type": "Answer", text: question.answer } })),
  } as const;
}
