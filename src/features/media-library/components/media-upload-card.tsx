"use client";

import Link from "next/link";
import { CheckCircle2, RefreshCw, Trash2, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import type { UploadQueueItem } from "../hooks/use-upload-media";
import type { MediaDetailsFormValues } from "../schemas/media-details.schema";
import { MediaDetailsForm } from "./media-details-form";
import { MediaKindIcon } from "./media-kind-icon";

interface MediaUploadCardProps {
  item: UploadQueueItem;
  onDetailsChange: (localId: string, values: MediaDetailsFormValues) => void;
  onUploadSingle: (item: UploadQueueItem, values: MediaDetailsFormValues) => void;
  onRemove: (localId: string) => void;
}

export function MediaUploadCard({ item, onDetailsChange, onUploadSingle, onRemove }: MediaUploadCardProps) {
  const { t } = useTranslation();
  const isBusy = item.phase === "uploading" || item.phase === "completing";
  const isDone = item.phase === "processing" || item.phase === "ready";

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
        <CardTitle className="flex min-w-0 items-center gap-2 text-base">
          <MediaKindIcon kind={item.kind} className="size-4 shrink-0 text-primary" />
          <span className="truncate">{item.file.name}</span>
        </CardTitle>
        {!isBusy && !isDone ? (
          <Button type="button" variant="ghost" size="icon" onClick={() => onRemove(item.localId)} aria-label={t("media.actions.close")}>
            <Trash2 className="size-4 text-muted-foreground" aria-hidden />
          </Button>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-4">
        {isBusy ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{item.phase === "uploading" ? t("media.upload.uploading", { percent: item.progress }) : t("media.upload.processing")}</span>
              <span>{item.progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary transition-all" style={{ width: `${item.progress}%` }} />
            </div>
          </div>
        ) : null}

        {item.phase === "failed" ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-soft p-3 text-xs text-destructive">
            <span className="flex items-center gap-1.5">
              <XCircle className="size-4 shrink-0" aria-hidden />
              {item.error || t("media.upload.failed")}
            </span>
            <Button type="button" size="sm" variant="outline" onClick={() => onUploadSingle(item, item.details)}>
              <RefreshCw className="size-3.5" aria-hidden />
              {t("media.actions.uploadAgain")}
            </Button>
          </div>
        ) : null}

        {isDone && item.media ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-success-soft p-3 text-xs text-success">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-4 shrink-0" aria-hidden />
              {t("media.upload.completed")}
            </span>
            <Link href={`/dashboard/media/${item.media.id}`} className="font-medium underline">
              {t("media.detailsTitle")}
            </Link>
          </div>
        ) : (
          <MediaDetailsForm
            bucket={item.isPrivate ? "private" : "public"}
            kind={item.kind}
            initialValues={item.details}
            isSubmitting={isBusy}
            submitLabel={t("media.actions.upload")}
            onChange={(values) => onDetailsChange(item.localId, values)}
            onSubmit={(values) => onUploadSingle(item, values)}
          />
        )}
      </CardContent>
    </Card>
  );
}
