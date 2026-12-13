"use client";

import { Check, CloudOff, Loader2, Pencil, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { BriefSaveState } from "../hooks/use-brief-autosave";

const ICONS = { saved: Check, pending: Pencil, saving: Loader2, offline: CloudOff, failed: TriangleAlert, changed: TriangleAlert } as const;

/** Autosave state, always visible (A-ART-12): saved, saving, kept on this device, or the server's refusal. */
export function BriefSaveStateLabel({ state, failure }: { state: BriefSaveState; failure: string | null }) {
  const { t } = useTranslation();
  const Icon = ICONS[state];
  return (
    <span role="status" aria-live="polite" className={`inline-flex items-center gap-1.5 text-sm ${state === "failed" || state === "changed" ? "text-destructive" : "text-muted-foreground"}`}>
      <Icon className={state === "saving" ? "size-4 animate-spin" : "size-4"} aria-hidden />
      {state === "failed" && failure ? failure : t(`briefEditor.save.${state}`)}
    </span>
  );
}
