"use client";

import { useEffect, useState } from "react";
import { CloudOff, Loader2, Check, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { SaveState } from "../types/article-editor.types";

/** Autosave state, always visible (A-ART-12): saved n seconds ago, saving, offline, conflict. */
export function SaveStateLabel({ state, savedAt }: { state: SaveState; savedAt: Date | null }) {
  const { t } = useTranslation();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 5_000);
    return () => (window.clearTimeout(first), window.clearInterval(timer));
  }, [savedAt]);
  const seconds = savedAt && now ? Math.max(1, Math.round((now - savedAt.getTime()) / 1000)) : null;
  const Icon = { saved: Check, saving: Loader2, offline: CloudOff, conflict: TriangleAlert, error: TriangleAlert }[state];
  return (
    <span role="status" aria-live="polite" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
      <Icon className={state === "saving" ? "size-4 animate-spin" : "size-4"} aria-hidden />
      {state === "saved" ? (seconds ? t("editor.save.savedAgo", { count: seconds }) : t("editor.save.saved")) : t(`editor.save.${state}`)}
    </span>
  );
}
