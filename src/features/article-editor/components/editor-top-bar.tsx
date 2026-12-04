"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { SaveState } from "../types/article-editor.types";
import { SaveStateLabel } from "./save-state";

interface EditorTopBarProps {
  state: SaveState;
  savedAt: Date | null;
  readOnly: boolean;
  saving: boolean;
  onSaveVersion: () => void;
  /** Publish and, later, review actions. */
  children?: ReactNode;
}

/**
 * Back to the list, save state and Save. Desktop: the top bar; phone: a sticky bottom bar (A-FORM-01).
 * Publish sits here; "Submit for review" joins it with slice 6.
 */
export function EditorTopBar({ state, savedAt, readOnly, saving, onSaveVersion, children }: EditorTopBarProps) {
  const { t } = useTranslation();
  return (
    <div data-action-bar className="fixed inset-x-0 bottom-(--dashboard-bottom-bar) z-20 flex items-center gap-3 border-t border-border bg-card p-3 sm:static sm:rounded-lg sm:border">
      <Link href="/dashboard/articles" className="hidden min-h-11 items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground sm:inline-flex">
        <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
        {t("articles.title")}
      </Link>
      <span className="flex-1 sm:text-center">
        <SaveStateLabel state={state} savedAt={savedAt} />
      </span>
      <Button type="button" variant="outline" className="min-h-11" disabled={readOnly || saving} onClick={onSaveVersion}>
        <Save className="size-4" aria-hidden />
        {t("editor.actions.saveVersion")}
      </Button>
      {children}
    </div>
  );
}
