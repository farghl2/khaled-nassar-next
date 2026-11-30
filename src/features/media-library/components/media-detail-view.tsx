"use client";

import { useState } from "react";
import { AlertCircle, RefreshCw, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { getChangedFields, hasChanges } from "@/shared/utils/dirty";
import { useDeleteMedia, useMedia, useUpdateMedia } from "../hooks/use-media";
import type { MediaDetailsFormValues } from "../schemas/media-details.schema";
import { MediaDetailsForm } from "./media-details-form";
import { MediaPreview } from "./media-preview";
import { MediaStatusBadge } from "./media-status-badge";
import { MediaUsageList } from "./media-usage-list";

function normalizeFormValue(val?: string | null): string {
  return val?.trim() ?? "";
}

export function MediaDetailView({ mediaId, canDelete = true }: { mediaId: string; canDelete?: boolean }) {
  const { t } = useTranslation();
  const { data: media, isPending, isError, refetch } = useMedia(mediaId);
  const updateMedia = useUpdateMedia(mediaId);
  const deleteMedia = useDeleteMedia({ redirectToLibrary: true });
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-64 w-full rounded-lg" />
        <Skeleton className="h-48 w-full rounded-lg" />
      </div>
    );
  }

  if (isError || !media) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <AlertCircle className="size-10 text-destructive" aria-hidden />
          <p className="text-sm font-medium text-foreground">{t("media.messages.loadError")}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
            <RefreshCw className="size-4" aria-hidden />
            {t("media.actions.retry")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const initialForm: MediaDetailsFormValues = {
    altAr: normalizeFormValue(media.altAr),
    altEn: normalizeFormValue(media.altEn),
    captionAr: normalizeFormValue(media.captionAr),
    captionEn: normalizeFormValue(media.captionEn),
    credit: normalizeFormValue(media.credit),
    sourceUrl: normalizeFormValue(media.sourceUrl),
    license: normalizeFormValue(media.license),
  };

  const handleSave = (values: MediaDetailsFormValues) => {
    const normalized: MediaDetailsFormValues = {
      altAr: normalizeFormValue(values.altAr),
      altEn: normalizeFormValue(values.altEn),
      captionAr: normalizeFormValue(values.captionAr),
      captionEn: normalizeFormValue(values.captionEn),
      credit: normalizeFormValue(values.credit),
      sourceUrl: normalizeFormValue(values.sourceUrl),
      license: normalizeFormValue(values.license),
    };
    if (!hasChanges(initialForm, normalized)) return;
    const diff = getChangedFields(initialForm, normalized);
    updateMedia.mutate(diff);
  };

  const inUse = media.usageCount > 0 || media.usages.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="truncate text-sm font-medium text-muted-foreground">{media.fileName}</p>
        <MediaStatusBadge status={media.status} />
      </div>

      <MediaPreview media={media} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("media.details.metadata")}</CardTitle>
        </CardHeader>
        <CardContent>
          <MediaDetailsForm
            bucket={media.bucket}
            kind={media.kind}
            initialValues={initialForm}
            isSubmitting={updateMedia.isPending}
            onSubmit={handleSave}
          />
        </CardContent>
      </Card>

      <MediaUsageList usages={media.usages} />

      {canDelete ? (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-base text-destructive">{t("media.danger.title")}</CardTitle>
            <CardDescription>{inUse ? t("media.danger.inUseBlocked") : t("media.danger.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            {confirmingDelete ? (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-foreground">{t("media.danger.confirmText")}</p>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="destructive" size="sm" disabled={deleteMedia.isPending} onClick={() => deleteMedia.mutate(media.id)}>
                    <Trash2 className="size-4" aria-hidden />
                    {deleteMedia.isPending ? t("media.actions.deleting") : t("media.actions.confirmDelete")}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setConfirmingDelete(false)}>
                    {t("media.actions.cancel")}
                  </Button>
                </div>
              </div>
            ) : (
              <Button type="button" variant="destructive" size="sm" disabled={inUse} onClick={() => setConfirmingDelete(true)}>
                <Trash2 className="size-4" aria-hidden />
                {t("media.actions.delete")}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
