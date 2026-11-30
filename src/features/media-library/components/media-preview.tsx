"use client";

import Image from "next/image";
import Link from "next/link";
import { AlertCircle, ExternalLink, Loader2, Lock, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { audioUrl, resolveMediaPreviewUrl } from "@/shared/media/media-urls";
import { usePrivateMediaLink } from "../hooks/use-media";
import type { MediaDetail } from "../types/media.types";
import { MediaKindIcon } from "./media-kind-icon";
import { MediaStatusBadge } from "./media-status-badge";

export function MediaPreview({ media }: { media: MediaDetail }) {
  const { t, i18n } = useTranslation();
  const privateLink = usePrivateMediaLink();
  const previewSrc = resolveMediaPreviewUrl(media);
  const alt = (i18n.language === "en" ? media.altEn || media.altAr : media.altAr || media.altEn) || media.fileName;

  if (media.status === "processing") {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
          <Loader2 className="size-8 animate-spin text-primary" aria-hidden />
          <MediaStatusBadge status="processing" />
          <p className="text-sm text-muted-foreground">{t("media.details.processingBanner")}</p>
        </CardContent>
      </Card>
    );
  }

  if (media.status === "failed") {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <AlertCircle className="size-8 text-destructive" aria-hidden />
          <MediaStatusBadge status="failed" />
          <p className="text-sm text-destructive">
            {t("media.details.failedBanner", { reason: media.processingError ?? t("errors.generic") })}
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/media/new">
              <RefreshCw className="size-4" aria-hidden />
              {t("media.actions.uploadAgain")}
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (media.bucket === "private") {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <Lock className="size-8 text-primary" aria-hidden />
          <p className="text-sm text-muted-foreground">{t("media.details.privateNotice")}</p>
          <Button type="button" size="sm" disabled={privateLink.isPending} onClick={() => privateLink.mutate(media.id)}>
            <ExternalLink className="size-4" aria-hidden />
            {t("media.actions.openPrivateLink")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (media.kind === "audio" && media.urls.audio) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 p-6">
          <MediaKindIcon kind="audio" className="size-10 text-primary" />
          <audio controls className="w-full" src={audioUrl(media.urls.audio)} />
        </CardContent>
      </Card>
    );
  }

  if (previewSrc) {
    return (
      <Card className="overflow-hidden">
        <div
          className="flex items-center justify-center bg-muted"
          style={media.dominantColor ? { backgroundColor: media.dominantColor } : undefined}
        >
          <Image
            src={previewSrc}
            alt={alt}
            width={media.width ?? 800}
            height={media.height ?? 600}
            className="max-h-96 w-auto object-contain"
          />
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center gap-2 py-12">
        <MediaKindIcon kind={media.kind} className="size-10 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{media.fileName}</p>
      </CardContent>
    </Card>
  );
}
