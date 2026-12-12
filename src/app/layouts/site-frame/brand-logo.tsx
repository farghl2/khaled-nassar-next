import Link from "next/link";
import type { SiteFrameView } from "@/shared/contracts/site-frame.contract";

/**
 * The logo, or the letter mark, with the header name and its second line. Links home. The accessible name
 * starts with the visible names (WCAG 2.5.3), then "Home page" for screen readers only.
 */
export function BrandLogo({ frame, homeLabel }: { frame: SiteFrameView; homeLabel: string }) {
  return (
    <Link href={`/${frame.language}`} className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg">
      {frame.logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- media URLs are already sized and served by the CDN.
        <img src={frame.logo.url} alt="" width={40} height={40} className="size-9 shrink-0 rounded-[10px] object-contain" />
      ) : (
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-primary font-display font-bold text-primary-foreground" aria-hidden>
          {frame.letterMark}
        </span>
      )}
      <span className="min-w-0">
        <span className="block truncate font-display text-[1.05rem] font-bold leading-tight">{frame.headerName}</span>
        {frame.headerSecondLine ? <span className="block truncate text-[0.7rem] text-muted-foreground">{frame.headerSecondLine}</span> : null}
        <span className="sr-only"> · {homeLabel}</span>
      </span>
    </Link>
  );
}
