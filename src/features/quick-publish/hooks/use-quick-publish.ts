"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { queryKeys } from "@/shared/api/query-keys";
import { createOutbox } from "@/shared/lib/outbox";
import { quickPublishService } from "../services/quick-publish.service";
import type { QueuedPost, QuickPublishRequest, QuickPublishSlots, ShareText } from "../types/quick-publish.types";

/** Kept under its first name, so posts queued before the move are still sent. */
const outbox = createOutbox<QueuedPost>("kn-quick-publish");

export type QuickState =
  | { step: "form" }
  | { step: "sending" }
  | { step: "waiting"; queuedAt: string }
  | { step: "done"; articleId: string; language: "ar" | "en"; share: ShareText | null }
  | { step: "error"; code: string | undefined; message: string };

export function useSectionOptions() {
  return useQuery({ queryKey: queryKeys.articles.sectionOptions(), queryFn: () => quickPublishService.sectionOptions(), staleTime: 300_000 });
}

/** What goes to the server: the post without the photo bytes and the queue time. */
function toRequest(post: QueuedPost): QuickPublishRequest {
  const { clientId, language, headline, twoLines, imageId, sectionId, slug, checklist, confirmRisky } = post;
  return { clientId, language, headline, twoLines, imageId, sectionId, slug, checklist, confirmRisky };
}

/** A request that never got an answer (no signal): keep it on the phone and try again later. */
const isOffline = (error: unknown) => !isAxiosError(error) || !error.response;

/**
 * Sends a breaking post (A-QUICK-01, F-J04): upload the photo, publish with the phone's client id, show
 * the card and WhatsApp text. Without a signal the post waits on the phone and is sent when the
 * connection returns; the client id makes a resend return the same article, never a second one.
 */
export function useQuickPublish(uploadImage: QuickPublishSlots["uploadImage"]) {
  const [state, setState] = useState<QuickState>({ step: "form" });
  const sending = useRef(false);

  const send = useCallback(
    async (post: QueuedPost): Promise<void> => {
      if (sending.current) return;
      sending.current = true;
      setState({ step: "sending" });
      try {
        let current = post;
        if (current.image && !current.imageId) {
          current = { ...current, imageId: await uploadImage(current.image, current.imageName ?? "photo.jpg"), image: undefined };
          await outbox.put(current);
        }
        const view = await quickPublishService.publish(toRequest(current));
        await outbox.remove(post.clientId);
        const share = await quickPublishService.shareText(view.id, post.language).catch(() => null);
        setState({ step: "done", articleId: view.id, language: post.language, share });
      } catch (error) {
        if (isOffline(error)) setState({ step: "waiting", queuedAt: post.queuedAt });
        else {
          await outbox.remove(post.clientId);
          const body = isAxiosError<{ error?: { code?: string; message?: string } }>(error) ? error.response?.data?.error : undefined;
          setState({ step: "error", code: body?.code, message: body?.message ?? "" });
        }
      } finally {
        sending.current = false;
      }
    },
    [uploadImage],
  );

  const submit = useCallback(
    async (post: Omit<QueuedPost, "queuedAt" | "clientId">) => {
      const queued: QueuedPost = { ...post, clientId: crypto.randomUUID(), queuedAt: new Date().toISOString() };
      await outbox.put(queued);
      if (typeof navigator !== "undefined" && !navigator.onLine) return setState({ step: "waiting", queuedAt: queued.queuedAt });
      await send(queued);
    },
    [send],
  );

  useEffect(() => {
    const flush = async () => {
      const [next] = await outbox.list();
      if (next) await send(next);
    };
    void flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, [send]);

  return { state, submit, reset: () => setState({ step: "form" }) };
}
