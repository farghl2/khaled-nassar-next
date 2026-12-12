import Image from "next/image";
import type { AboutPageView } from "@/shared/contracts/about-page.contract";

type Labels = { socials: string; networks: Record<string, string> };

/** Photo, name (the page's h1), title, short bio and the accounts shown on About (R-PAGE-01). */
export function AboutHero({ page, labels }: { page: AboutPageView; labels: Labels }) {
  const focus = page.photo ? `${Math.round(page.photo.focus.x * 100)}% ${Math.round(page.photo.focus.y * 100)}%` : undefined;
  return (
    <header className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:text-start">
      {page.photo ? (
        <Image
          src={page.photo.url}
          width={160}
          height={160}
          alt={page.photo.alt}
          priority
          sizes="160px"
          className="size-32 shrink-0 rounded-full object-cover sm:size-40"
          style={{ objectPosition: focus }}
          data-testid="about-photo"
        />
      ) : null}
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">{page.name}</h1>
        {page.title ? <p className="text-lg font-semibold text-primary">{page.title}</p> : null}
        {page.shortBio ? <p className="max-w-2xl text-lg text-muted-foreground">{page.shortBio}</p> : null}
        {page.socials.length > 0 ? (
          <ul aria-label={labels.socials} className="flex flex-wrap justify-center gap-2 sm:justify-start">
            {page.socials.map((social) => (
              <li key={social.key}>
                <a href={social.url} rel="me noopener" target="_blank" className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-semibold hover:border-primary">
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
