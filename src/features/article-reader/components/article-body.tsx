import { PlayCircle } from "lucide-react";
import type { BodyBlockDto } from "@/shared/contracts/article-blocks.contract";
import type { PublicImage } from "@/shared/contracts/public-articles.contract";
import { youtubeEmbedUrl } from "../lib/video-embed";
import { ArticleFigure } from "./article-figure";
import { RichText } from "@/shared/components/common/rich-text";

type Labels = { why: string; take: string; video: string };

/**
 * The body (T-AI-01, T-AI-03): real headings, lists, tables and links; each labelled block is its own
 * section with an h2, and "My take" looks clearly different (R-ART-02).
 */
export function ArticleBody({ blocks, images, labels }: { blocks: readonly BodyBlockDto[]; images: Record<string, PublicImage>; labels: Labels }) {
  return (
    <div className="flex flex-col gap-5 text-[1.125rem] leading-relaxed">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "paragraph":
            return block.content.length ? <p key={index}><RichText runs={block.content} /></p> : null;
          case "heading":
            return block.level === 2 ? <h2 key={index} className="font-display text-2xl font-bold"><RichText runs={block.content} /></h2> : <h3 key={index} className="text-xl font-bold"><RichText runs={block.content} /></h3>;
          case "list": {
            const List = block.ordered ? "ol" : "ul";
            return <List key={index} className={block.ordered ? "list-decimal ps-6" : "list-disc ps-6"}>{block.items.map((item, i) => <li key={i}><RichText runs={item} /></li>)}</List>;
          }
          case "quote":
            return <blockquote key={index} className="border-s-4 border-border ps-4 italic"><RichText runs={block.content} />{block.cite ? <footer className="mt-1 text-sm not-italic text-muted-foreground">— {block.cite}</footer> : null}</blockquote>;
          case "why_it_matters":
            return <section key={index} className="rounded-lg bg-primary-soft p-4"><h2 className="mb-2 font-display text-lg font-bold text-primary">{labels.why}</h2><p><RichText runs={block.content} /></p></section>;
          case "my_take":
            return <section key={index} className="rounded-lg border-2 border-accent bg-accent-soft p-4"><h2 className="mb-2 font-display text-lg font-bold text-accent-strong">{labels.take}</h2><p><RichText runs={block.content} /></p></section>;
          case "image":
            return images[block.mediaId] ? <ArticleFigure key={index} image={images[block.mediaId]!} caption={block.caption} /> : null;
          case "gallery":
            return <div key={index} className="flex snap-x snap-mandatory gap-3 overflow-x-auto">{block.mediaIds.map((id) => images[id] ? <div key={id} className="w-[85%] shrink-0 snap-center sm:w-[60%]"><ArticleFigure image={images[id]!} /></div> : null)}</div>;
          case "video": {
            if (!block.url) return null;
            const embed = youtubeEmbedUrl(block.url);
            return embed ? (
              <div key={index} className="aspect-video w-full overflow-hidden rounded-lg"><iframe src={embed} title={block.caption ?? labels.video} className="size-full" loading="lazy" allowFullScreen /></div>
            ) : (
              <a key={index} href={block.url} rel="noopener" target="_blank" className="flex min-h-11 items-center gap-2 rounded-lg border border-border p-4 font-semibold text-primary"><PlayCircle className="size-5" aria-hidden />{block.caption ?? labels.video}</a>
            );
          }
          case "pull_quote":
            return block.text ? <figure key={index} className="border-y border-border py-4 text-center"><blockquote className="font-display text-2xl font-bold">{block.text}</blockquote>{block.by ? <figcaption className="mt-2 text-sm text-muted-foreground">{block.by}</figcaption> : null}</figure> : null;
          case "table":
            return (
              <div key={index} className="overflow-x-auto"><table className="w-full border-collapse text-base">{block.caption ? <caption className="mb-2 text-start text-sm text-muted-foreground">{block.caption}</caption> : null}<thead><tr>{block.head.map((cell, i) => <th key={i} scope="col" className="border-b border-border p-2 text-start">{cell}</th>)}</tr></thead><tbody>{block.rows.map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c} className="border-b border-border p-2">{cell}</td>)}</tr>)}</tbody></table></div>
            );
        }
      })}
    </div>
  );
}
