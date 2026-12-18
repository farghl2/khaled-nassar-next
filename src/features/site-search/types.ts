/** One search result as the page gets it from the composition root (structural: features don't import server code). */
export type SearchHitView = {
  kind: "article" | "story_file" | "brief";
  title: string;
  summary: string;
  path: string;
  publishedAt: string;
  articleType: string | null;
  sectionName: string | null;
  image: { url: string; width: number; height: number; alt: string | null } | null;
  highlights: [number, number][];
};

export type SearchSectionOption = { id: string; name: string };
