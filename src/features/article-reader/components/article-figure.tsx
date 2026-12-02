import Image from "next/image";
import type { PublicImage } from "@/shared/contracts/public-articles.contract";

/** An image with its caption and credit, width and height reserved so nothing jumps (R-ART-09). */
export function ArticleFigure({ image, caption, priority = false }: { image: PublicImage; caption?: string | null; priority?: boolean }) {
  const text = caption ?? image.caption;
  return (
    <figure className="flex flex-col gap-2">
      <Image
        src={image.url}
        width={image.width}
        height={image.height}
        alt={image.alt ?? ""}
        priority={priority}
        sizes="(min-width: 768px) 720px, 100vw"
        className="h-auto w-full rounded-lg"
        style={image.dominantColor ? { backgroundColor: image.dominantColor } : undefined}
      />
      {text || image.credit ? (
        <figcaption className="text-sm text-muted-foreground">
          {text}
          {text && image.credit ? " · " : null}
          {image.credit}
        </figcaption>
      ) : null}
    </figure>
  );
}
