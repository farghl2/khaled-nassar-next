import Image from "next/image";
import type { PublicWorkDto } from "@/shared/contracts/works.contract";

/**
 * A book's cover (spec 10 §8): the uploaded image, or the prototype's generated cover in the work's colour
 * with its genre, title and author. The generated one repeats the card's text, so screen readers skip it.
 */
export function BookCover({ work, sizes = "(min-width: 768px) 180px, 45vw" }: { work: PublicWorkDto; sizes?: string }) {
  const frame = "aspect-[2/3] w-full rounded-e-xl rounded-s-md shadow-[inset_6px_0_0_rgba(0,0,0,0.18),0_6px_16px_rgba(0,0,0,0.18)] rtl:shadow-[inset_-6px_0_0_rgba(0,0,0,0.18),0_6px_16px_rgba(0,0,0,0.18)]";
  if (work.cover)
    return <Image src={work.cover.url} width={work.cover.width} height={work.cover.height} alt={work.cover.alt} sizes={sizes} className={`${frame} object-cover`} />;
  const hue = work.coverHue;
  return (
    <div
      aria-hidden="true"
      className={`${frame} relative flex flex-col justify-between overflow-hidden px-3 py-3.5 text-white`}
      style={{ background: `linear-gradient(160deg, hsl(${hue} 45% 38%), hsl(${hue + 25} 50% 20%))` }}
    >
      <span className="text-[0.65rem] font-semibold tracking-wide">{work.genre?.text ?? ""}</span>
      <span lang={work.title.language} className="font-display text-[1.05rem] font-bold leading-snug">
        {work.title.text}
      </span>
      <span lang={work.author.language} className="text-[0.72rem]">
        {work.author.text}
      </span>
    </div>
  );
}
