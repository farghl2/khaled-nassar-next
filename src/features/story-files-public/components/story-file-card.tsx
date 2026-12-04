import Image from "next/image";
import Link from "next/link";
import type { PublicStoryFileCard } from "@/shared/contracts/public-story-files.contract";
import type { Language } from "@/shared/config/languages";
import { siteDate } from "../lib/dates";

type Labels = { active: string; closed: string; updates: (count: number) => string };

/** One file on /files (spec 05 §8): image with reserved size, status pill, name, where things stand, updates · date. */
export function StoryFileCard({ file, language, labels }: { file: PublicStoryFileCard; language: Language; labels: Labels }) {
  return (
    <Link href={`/${language}/files/${file.slug}`} className={`flex h-full flex-col gap-2 rounded-lg border border-border bg-card p-3.5 hover:border-primary ${file.status === "closed" ? "opacity-80" : ""}`}>
      {file.image ? (
        <Image
          src={file.image.url}
          width={file.image.width}
          height={file.image.height}
          alt={(language === "ar" ? file.image.altAr : file.image.altEn) ?? ""}
          sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
          className="aspect-video w-full rounded-md object-cover"
          style={file.image.dominantColor ? { backgroundColor: file.image.dominantColor } : undefined}
        />
      ) : null}
      <span className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold ${file.status === "active" ? "bg-primary-soft text-primary" : "bg-muted text-muted-foreground"}`}>
        {file.status === "active" ? labels.active : labels.closed}
      </span>
      <h3 className="font-display text-base font-bold leading-snug">{file.name}</h3>
      <p className="line-clamp-3 text-sm text-muted-foreground">{file.where}</p>
      <span className="mt-auto text-xs text-muted-foreground">
        {labels.updates(file.updates)}
        {file.lastUpdatedAt ? <> · <time dateTime={file.lastUpdatedAt}>{siteDate(file.lastUpdatedAt, language)}</time></> : null}
      </span>
    </Link>
  );
}
