"use client";

import { useEffect, useState } from "react";

/**
 * Keeps an unsaved form on this device so closing the page by accident loses nothing (A-FORM-01).
 * Storage can be missing or blocked (private mode); then drafts are simply not kept.
 */
export function readDraft<TValues>(key: string): TValues | null {
  try {
    const raw = window.localStorage.getItem(`draft:${key}`);
    return raw ? (JSON.parse(raw) as TValues) : null;
  } catch {
    return null;
  }
}

export function clearDraft(key: string): void {
  try {
    window.localStorage.removeItem(`draft:${key}`);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}

/** Saves `values` under `key` half a second after they stop changing. */
export function useSaveDraft<TValues>(key: string, values: TValues, enabled = true): void {
  const [serialized] = useState(() => ({ last: "" }));
  useEffect(() => {
    if (!enabled) return;
    const next = JSON.stringify(values);
    if (next === serialized.last) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(`draft:${key}`, next);
        serialized.last = next;
      } catch {
        // Storage full or blocked: the form still works, without a draft.
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [enabled, key, serialized, values]);
}
