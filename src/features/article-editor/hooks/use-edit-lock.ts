"use client";

import { useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { articleEditorService } from "../services/article-editor.service";
import type { ArticleLanguage } from "../types/article-editor.types";

const RENEW_MS = 30_000;

const TAB_KEY = "kn-editor-tab-token";

/**
 * One token per open editor tab; the server lets one tab hold the lock (F-J02 "Opened elsewhere").
 * Kept in sessionStorage, which is per tab and survives a reload, so reloading never locks you out.
 */
export function useTabToken(): string {
  const [token] = useState(() => {
    try {
      const saved = window.sessionStorage.getItem(TAB_KEY);
      if (saved) return saved;
      const fresh = `tab-${crypto.randomUUID()}`;
      window.sessionStorage.setItem(TAB_KEY, fresh);
      return fresh;
    } catch {
      return `tab-${crypto.randomUUID()}`;
    }
  });
  return token;
}

/**
 * Takes the edit lock and renews it every 30 seconds; releases it when the editor closes.
 * `heldBy` is the other person's name when another tab has it: the editor then becomes read-only.
 */
export function useEditLock(id: string, language: ArticleLanguage, token: string, enabled: boolean) {
  const [heldBy, setHeldBy] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    const hold = async () => {
      try {
        await articleEditorService.holdLock(id, language, token);
        if (!stopped) setHeldBy(null);
      } catch (error) {
        if (!stopped && isAxiosError(error) && error.response?.status === 423) {
          const message = (error.response.data as { error?: { message?: string } } | undefined)?.error?.message ?? "";
          setHeldBy(message || "—");
        }
      }
    };
    void hold();
    const timer = window.setInterval(() => void hold(), RENEW_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      void articleEditorService.releaseLock(id, language, token).catch(() => undefined);
    };
  }, [enabled, id, language, token]);

  return { heldBy, readOnly: heldBy !== null };
}
