export type LlmsLink = { title: string; url: string; note?: string };

export type LlmsInput = {
  siteName: string;
  description: string;
  /** Who writes the site, e.g. "Khaled Nassar, Kuwaiti journalist". */
  author: string;
  statement: string;
  sections: readonly { heading: string; links: readonly LlmsLink[] }[];
};

/**
 * /llms.txt (T-AI-04, llmstxt.org): the site name, a one-line summary, who writes it, then lists of
 * links to the pages and files a language model should read first. Empty sections are left out.
 */
export function buildLlmsTxt(input: LlmsInput): string {
  const lines = [`# ${input.siteName}`, "", `> ${input.description}`, "", `${input.author}. ${input.statement}`];
  for (const section of input.sections) {
    if (section.links.length === 0) continue;
    lines.push("", `## ${section.heading}`, "");
    for (const link of section.links) lines.push(`- [${link.title}](${link.url})${link.note ? `: ${link.note}` : ""}`);
  }
  return `${lines.join("\n")}\n`;
}
