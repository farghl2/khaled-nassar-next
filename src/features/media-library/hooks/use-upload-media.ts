"use client";

import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useTranslation } from "react-i18next";
import { queryKeys } from "@/shared/api/query-keys";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";
import { reportError } from "@/shared/lib/report-error";
import type { MediaDetailsFormValues } from "../schemas/media-details.schema";
import { mediaService } from "../services/media.service";
import type { MediaItem, MediaKind } from "../types/media.types";

export type UploadPhase = "queued" | "uploading" | "completing" | "processing" | "ready" | "failed";

export interface UploadQueueItem {
  localId: string;
  file: File;
  kind: MediaKind;
  isPrivate: boolean;
  progress: number;
  phase: UploadPhase;
  error?: string;
  media?: MediaItem;
  details: MediaDetailsFormValues;
}

const DOCUMENT_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export function detectMediaKind(mimeType: string): MediaKind | null {
  if (mimeType === "image/svg+xml") return null;
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("audio/")) return "audio";
  if (DOCUMENT_TYPES.has(mimeType)) return "document";
  return null;
}

function extractErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError<ApiErrorBody>(error)) {
    return error.response?.data?.error?.message ?? error.message;
  }
  return error instanceof Error ? error.message : fallback;
}

export function useUploadMedia() {
  const [items, setItems] = useState<UploadQueueItem[]>([]);
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  const updateItem = useCallback((localId: string, patch: Partial<UploadQueueItem>) => {
    setItems((prev) => prev.map((item) => (item.localId === localId ? { ...item, ...patch } : item)));
  }, []);

  const addFiles = useCallback(
    (files: File[], isPrivate: boolean) => {
      const added: UploadQueueItem[] = [];
      for (const file of files) {
        const kind = detectMediaKind(file.type);
        if (!kind) {
          reportError(new Error(t("media.upload.unsupportedType", { type: file.type || file.name })), {
            source: "useUploadMedia",
          });
          continue;
        }
        added.push({
          localId: crypto.randomUUID(),
          file,
          kind,
          isPrivate,
          progress: 0,
          phase: "queued",
          details: {},
        });
      }
      if (added.length > 0) {
        setItems((prev) => [...prev, ...added]);
      }
      return added;
    },
    [t],
  );

  const updateDetails = useCallback(
    (localId: string, details: MediaDetailsFormValues) => {
      updateItem(localId, { details });
    },
    [updateItem],
  );

  const removeItem = useCallback((localId: string) => {
    setItems((prev) => prev.filter((item) => item.localId !== localId));
  }, []);

  const uploadSingle = useCallback(
    async (item: UploadQueueItem, overrideDetails?: MediaDetailsFormValues): Promise<MediaItem | null> => {
      const details = overrideDetails ?? item.details;
      updateItem(item.localId, { phase: "uploading", progress: 0, error: undefined, details });

      try {
        const started = await mediaService.startUpload({
          kind: item.kind,
          private: item.isPrivate,
          fileName: item.file.name,
          contentType: item.file.type,
          bytes: item.file.size,
        });

        await mediaService.uploadFile(started.uploadUrl, item.file, started.headers, (percent) => {
          updateItem(item.localId, { progress: percent });
        });

        updateItem(item.localId, { phase: "completing", progress: 100 });
        const created = await mediaService.completeUpload(started.uploadId, details);
        updateItem(item.localId, { phase: created.status === "ready" ? "ready" : "processing", media: created });
        void queryClient.invalidateQueries({ queryKey: queryKeys.media.all });
        return created;
      } catch (error) {
        const msg = extractErrorMessage(error, t("media.upload.failed"));
        updateItem(item.localId, { phase: "failed", error: msg });
        reportError(error, { source: "useUploadMedia" });
        return null;
      }
    },
    [queryClient, t, updateItem],
  );

  return {
    items,
    addFiles,
    updateDetails,
    removeItem,
    uploadSingle,
  };
}
