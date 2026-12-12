import Link from "next/link";
import type { SiteFrameView } from "@/shared/contracts/site-frame.contract";

/** The logo, or the letter mark, with the header name and its second line. Links home. */
export function BrandLogo({ frame, homeLabel }: { frame: SiteFrameView; homeLabel: string }) {
  return (
    <Link href={`/${frame.language}`} className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg" aria-label={`${frame.siteName} · ${homeLabel}`}>
      {frame.logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- media URLs are already sized and served by the CDN.
        <img src={frame.logo.url} alt="" width={40} height={40} className="size-10 shrink-0 rounded-lg object-contain" />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary font-display text-lg font-bold text-primary-foreground" aria-hidden>
          {frame.letterMark}
        </span>
      )}
      <span className="min-w-0" aria-hidden>
        <span className="block truncate font-display text-lg font-bold leading-tight">{frame.headerName}</span>
        {frame.headerSecondLine ? <span className="block truncate text-xs text-muted-foreground">{frame.headerSecondLine}</span> : null}
      </span>
    </Link>
  );
}
