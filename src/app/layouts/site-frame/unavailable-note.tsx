"use client";

import { X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { isLanguage } from "@/shared/config/languages";
import { UNAVAILABLE_PARAM } from "@/shared/routing/unavailable";

/** "This article is available in Arabic only" after a content page sent the reader here (F-R03, §8.4). */
export function UnavailableNote({ labels }: { labels: { ar: string; en: string; close: string } }) {
  const availableIn = useSearchParams()?.get(UNAVAILABLE_PARAM) ?? "";
  const [closed, setClosed] = useState(false);
  if (closed || !isLanguage(availableIn)) return null;
  return (
    <div role="status" className="border-b bg-warning-soft">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4">
        <p className="me-auto py-2 font-medium">{labels[availableIn]}</p>
        <button type="button" onClick={() => setClosed(true)} aria-label={labels.close} className="grid size-11 place-items-center rounded-lg hover:bg-background">
          <X className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
