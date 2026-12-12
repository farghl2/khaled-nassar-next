"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import type { IntroVideo as IntroVideoLink } from "@/shared/vocabulary/about-page";

type Labels = { play: string; title: string; opensFrom: string };

/**
 * The intro video as a button first (spec 08 §8.3): YouTube or Vimeo code loads only after the reader taps
 * play (R-UX-02). Without JavaScript the button is a plain link to the video.
 */
export function IntroVideo({ video, labels }: { video: IntroVideoLink; labels: Labels }) {
  const [playing, setPlaying] = useState(false);
  if (playing)
    return (
      <div className="aspect-video w-full overflow-hidden rounded-lg bg-muted">
        <iframe src={video.embedUrl} title={labels.title} className="size-full" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
      </div>
    );
  return (
    <a
      href={video.watchUrl}
      onClick={(event) => {
        event.preventDefault();
        setPlaying(true);
      }}
      className="group flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-lg border border-border bg-muted text-center hover:border-primary"
    >
      <span className="flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground group-hover:scale-105">
        <Play className="size-7" aria-hidden />
      </span>
      <span className="font-semibold">{labels.play}</span>
      <span className="text-sm text-muted-foreground">{labels.opensFrom}</span>
    </a>
  );
}
