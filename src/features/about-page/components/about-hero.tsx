import Image from "next/image";
import type { AboutPageView } from "@/shared/contracts/about-page.contract";

type Labels = { socials: string; networks: Record<string, string> };

/** Photo, name (the page's h1), title, short bio and the accounts shown on About (R-PAGE-01). */
export function AboutHero({ page, labels }: { page: AboutPageView; labels: Labels }) {
  const focus = page.photo ? `${Math.round(page.photo.focus.x * 100)}% ${Math.round(page.photo.focus.y * 100)}%` : undefined;
  return (
    <header className="flex items-center gap-4">
      {page.photo ? (
        <Image
          src={page.photo.url}
          width={96}
          height={96}
          alt={page.photo.alt}
          priority
          sizes="96px"
          className="size-24 shrink-0 rounded-full bg-muted object-cover"
          style={{ objectPosition: focus }}
          data-testid="about-photo"
        />
      ) : null}
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="font-display text-[1.8rem] font-bold leading-tight">{page.name}</h1>
        {page.title ? <p className="text-muted-foreground">{page.title}</p> : null}
        {page.shortBio ? <p className="sr-only">{page.shortBio}</p> : null}
        {page.socials.length > 0 ? (
          <ul aria-label={labels.socials} className="flex flex-wrap gap-1.5">
            {page.socials.map((social) => (
              <li key={social.key}>
                <a href={social.url} rel="me noopener" target="_blank" className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3 text-sm font-semibold hover:border-primary">
                  {labels.networks[social.key] ?? social.key}
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </header>
  );
}
