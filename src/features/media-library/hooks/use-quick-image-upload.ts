"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MediaDetailsFormValues } from "../schemas/media-details.schema";
import type { MediaItem } from "../types/media.types";
import { useMedia } from "./use-media";
import { useUploadMedia } from "./use-upload-media";

/** Same limit as the server's public image rule (media-kind.ts). */
export const QUICK_IMAGE_MAX_BYTES = 15 * 1024 * 1024;
export const QUICK_IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/gif";

const READY_PAUSE_MS = 700;

export type QuickUploadStep = "pick" | "details" | "uploading" | "processing" | "ready" | "failed";

/**
 * One image from the editor's picker straight into the library: choose it, add the credit, upload it,
 * then wait until the processing job marks it ready and hand it back. Only a ready image can be used
 * (assert-media-usable), so `onReady` fires once, after processing.
 */
export function useQuickImageUpload(onReady: (item: MediaItem) => void) {
  const { items, addFiles, removeItem, uploadSingle } = useUploadMedia();
  const [localId, setLocalId] = useState<string | null>(null);
  const item = items.find((entry) => entry.localId === localId) ?? null;
  const mediaId = item?.media?.id ?? "";
  const { data: processed } = useMedia(mediaId, item?.phase === "processing");

  const file = item?.file ?? null;
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (previewUrl && URL.revokeObjectURL(previewUrl)), [previewUrl]);

  const status = item?.phase === "ready" ? "ready" : processed?.status;
  let step: QuickUploadStep = "pick";
  if (item) {
    if (item.phase === "queued") step = "details";
    else if (item.phase === "uploading" || item.phase === "completing") step = "uploading";
    else if (item.phase === "failed" || status === "failed") step = "failed";
    else if (status === "ready") step = "ready";
    else step = "processing";
  }

  const onReadyRef = useRef(onReady);
  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  // Hand the image back a moment after it's ready, so the "ready" tick is seen before the picker closes.
  const handedBack = useRef<string | null>(null);
  const readyItem = item?.phase === "ready" ? item.media : processed?.status === "ready" ? processed : undefined;
  useEffect(() => {
    if (!readyItem || handedBack.current === readyItem.id) return;
    const timer = setTimeout(() => {
      handedBack.current = readyItem.id;
      onReadyRef.current(readyItem);
    }, READY_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [readyItem]);

  const choose = useCallback(
    (picked: File) => {
      if (localId) removeItem(localId);
      const [added] = addFiles([picked], false);
      setLocalId(added?.localId ?? null);
    },
    [addFiles, localId, removeItem],
  );

  const upload = useCallback(
    (details: MediaDetailsFormValues) => {
      if (item) void uploadSingle(item, details);
    },
    [item, uploadSingle],
  );

  const reset = useCallback(() => {
    if (localId) removeItem(localId);
    setLocalId(null);
    handedBack.current = null;
  }, [localId, removeItem]);

  return { step, file, previewUrl, progress: item?.progress ?? 0, details: item?.details ?? {}, error: item?.error, choose, upload, reset };
}
