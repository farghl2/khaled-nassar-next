import { RichText } from "@/shared/components/common/rich-text";
import type { PageBlockDto } from "@/shared/contracts/pages.contract";

/** A static page's body (spec 08 §2.9): real headings, lists and quotes, plain HTML that reads without JavaScript. */
export function PageBody({ blocks }: { blocks: readonly PageBlockDto[] }) {
  return (
    <div className="flex flex-col gap-4 text-[1.15rem] leading-[1.85]">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "paragraph":
            return block.content.length ? (
              <p key={index}>
                <RichText runs={block.content} />
              </p>
            ) : null;
          case "heading":
            return block.level === 2 ? (
              <h2 key={index} className="mt-4 font-display text-[1.25rem] font-bold">
                <RichText runs={block.content} />
              </h2>
            ) : (
              <h3 key={index} className="mt-2 text-lg font-bold">
                <RichText runs={block.content} />
              </h3>
            );
          case "list": {
            const List = block.ordered ? "ol" : "ul";
            return (
              <List key={index} className={block.ordered ? "list-decimal ps-6" : "list-disc ps-6"}>
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>
                    <RichText runs={item} />
                  </li>
                ))}
              </List>
            );
          }
          case "quote":
            return (
              <blockquote key={index} className="border-s-4 border-border ps-4 italic">
                <RichText runs={block.content} />
                {block.cite ? <footer className="mt-1 text-sm not-italic text-muted-foreground">— {block.cite}</footer> : null}
              </blockquote>
            );
        }
      })}
    </div>
  );
}
