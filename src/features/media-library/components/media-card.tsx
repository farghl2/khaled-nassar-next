"use client";

import Image from "next/image";
import Link from "next/link";
import { Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/shared/components/ui/card";
import { resolveMediaPreviewUrl } from "@/shared/media/media-urls";
import type { MediaItem } from "../types/media.types";
import { MediaKindIcon } from "./media-kind-icon";
import { MediaStatusBadge } from "./media-status-badge";

interface MediaCardProps {
  item: MediaItem;
  onSelect?: (item: MediaItem) => void;
}

export function MediaCard({ item, onSelect }: MediaCardProps) {
  const { t, i18n } = useTranslation();
  const previewSrc = resolveMediaPreviewUrl(item);
  const alt = (i18n.language === "en" ? item.altEn || item.altAr : item.altAr || item.altEn) || item.fileName;

  const content = (
    <Card className="group gap-0 overflow-hidden py-0 transition-colors hover:border-primary/50">
      <div
        className="relative flex aspect-4/3 w-full items-center justify-center overflow-hidden bg-muted"
        style={item.dominantColor ? { backgroundColor: item.dominantColor } : undefined}
      >
        {previewSrc ? (
          <Image
            src={previewSrc}
            alt={alt}
            width={item.width ?? 640}
            height={item.height ?? 480}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="h-full w-full object-cover transition-transform group-hover:scale-[1.02]"
          />
        ) : (
          <MediaKindIcon kind={item.kind} className="size-10 text-muted-foreground" />
        )}
        <div className="absolute start-2 top-2 flex items-center gap-1.5">
          <MediaStatusBadge status={item.status} />
        </div>
        {item.bucket === "private" ? (
          <span
            className="absolute end-2 top-2 flex size-6 items-center justify-center rounded-full bg-background/85 text-foreground"
            title={t("media.details.bucketPrivate")}
          >
            <Lock className="size-3.5" aria-hidden />
          </span>
        ) : null}
      </div>
      <CardContent className="flex items-center justify-between gap-2 p-3">
        <div className="min-w-0 flex-1 text-start">
          <p className="truncate text-sm font-medium text-foreground">{item.fileName}</p>
          <p className="truncate text-xs text-muted-foreground">{t(`media.kinds.${item.kind}`)}</p>
        </div>
        <MediaKindIcon kind={item.kind} className="size-4 shrink-0 text-muted-foreground" />
      </CardContent>
    </Card>
  );

  if (onSelect) {
    return (
      <button type="button" onClick={() => onSelect(item)} className="w-full text-start focus-visible:outline-none">
        {content}
      </button>
    );
  }

  return (
    <Link href={`/dashboard/media/${item.id}`} className="block focus-visible:outline-none">
      {content}
    </Link>
  );
}
