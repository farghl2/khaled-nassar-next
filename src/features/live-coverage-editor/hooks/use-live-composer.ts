"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useTranslation } from "react-i18next";
import { queryKeys } from "@/shared/api/query-keys";
import { createOutbox } from "@/shared/lib/outbox";
import { reportError } from "@/shared/lib/report-error";
import { liveService } from "../services/live.service";
import type { LiveEditorSlots, QueuedLiveUpdate } from "../types/live-editor.types";
import { liveErrorMessage } from "./live-error-message";

const outbox = createOutbox<QueuedLiveUpdate>("kn-live-updates");

/** No answer at all (no signal): keep the update on the phone and try again when the connection returns. */
const isOffline = (error: unknown) => !isAxiosError(error) || !error.response;

export type ComposerDraft = { text: string; isKey: boolean; image?: Blob; imageName?: string };

/**
 * Posts live updates from the phone (F-J10): each gets a client id and waits in the outbox first, so a weak
 * signal or a closed tab loses nothing ("Waiting to send"); a resend returns the same update, never a second.
 */
export function useLiveComposer(coverageId: string, uploadImage: LiveEditorSlots["uploadImage"]) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const [waiting, setWaiting] = useState<QueuedLiveUpdate[]>([]);
  const [sending, setSending] = useState(false);
  const busy = useRef(false);

  const refresh = useCallback(async () => setWaiting((await outbox.list()).filter((item) => item.coverageId === coverageId)), [coverageId]);

  const flush = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    try {
      for (const queued of (await outbox.list()).filter((item) => item.coverageId === coverageId)) {
        let item = queued;
        try {
          if (item.image && !item.imageId) {
            item = { ...item, imageId: await uploadImage(item.image, item.imageName ?? "photo.jpg"), image: undefined };
            await outbox.put(item);
          }
          await liveService.post(coverageId, { clientId: item.clientId, text: item.text, isKey: item.isKey, ...(item.imageId ? { imageId: item.imageId } : {}) });
          await outbox.remove(item.clientId);
        } catch (error) {
          if (isOffline(error)) break;
          // Refused for good (ended, bad photo): drop it and say why, so the queue never sticks.
          await outbox.remove(item.clientId);
          reportError(error, { source: "live", message: liveErrorMessage(t, error) });
        }
      }
    } finally {
      busy.current = false;
      setSending(false);
      await refresh();
      void queryClient.invalidateQueries({ queryKey: queryKeys.live.detail(coverageId) });
    }
  }, [coverageId, uploadImage, refresh, queryClient, t]);

  const submit = useCallback(
    async (draft: ComposerDraft) => {
      await outbox.put({ ...draft, clientId: crypto.randomUUID(), queuedAt: new Date().toISOString(), coverageId });
      await refresh();
      if (navigator.onLine) await flush();
    },
    [coverageId, refresh, flush],
  );

  useEffect(() => {
    const onOnline = () => void flush();
    onOnline();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [flush]);

  return { submit, waiting, sending };
}
