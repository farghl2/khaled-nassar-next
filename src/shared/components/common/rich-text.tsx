import type { InlineRunDto } from "@/shared/contracts/article-blocks.contract";

/** Inline runs as HTML elements (spec 03 §2.1): never raw HTML, so nothing a writer pastes can run on the page. */
export function RichText({ runs }: { runs: readonly InlineRunDto[] }) {
  return (
    <>
      {runs.map((run, index) => {
        let node: React.ReactNode = run.text;
        if (run.marks?.includes("italic")) node = <em>{node}</em>;
        if (run.marks?.includes("bold")) node = <strong>{node}</strong>;
        if (run.link) {
          const external = /^https?:/i.test(run.link);
          node = (
            <a href={run.link} className="text-primary underline underline-offset-4" {...(external ? { rel: "noopener", target: "_blank" } : {})}>
              {node}
            </a>
          );
        }
        return <span key={index}>{node}</span>;
      })}
    </>
  );
}
