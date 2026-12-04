"use client";

import { useState } from "react";
import { ImageIcon, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { EditorSlots } from "../types/article-editor.types";

interface FeaturedImageCardProps extends EditorSlots {
  imageId: string | null;
  disabled: boolean;
  warnings: string[];
  onChange: (imageId: string | null) => void;
}

/** Featured image from the media library; caption and credit come from the media item (spec 02). */
export function FeaturedImageCard({ imageId, disabled, warnings, onChange, renderMediaPicker }: FeaturedImageCardProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <details open className="rounded-lg border border-border bg-card" id="featuredImageId">
      <summary className="flex min-h-11 cursor-pointer items-center p-4 font-semibold">{t("editor.cards.featuredImage")}</summary>
      <div className="flex flex-col gap-3 px-4 pb-4">
        {imageId ? (
          <div className="flex items-center justify-between gap-2 rounded-md bg-muted p-3 text-sm">
            <span className="flex items-center gap-2"><ImageIcon className="size-4" aria-hidden />{t("editor.featured.chosen")}</span>
            <Button type="button" variant="ghost" size="icon" className="size-11 sm:size-8" disabled={disabled} aria-label={t("editor.featured.remove")} onClick={() => onChange(null)}>
              <X className="size-4" aria-hidden />
            </Button>
          </div>
        ) : null}
        {warnings.includes("FEATURED_IMAGE_TOO_NARROW") ? <p className="text-sm text-warning">{t("editor.featured.tooNarrow")}</p> : null}
        <Button type="button" variant="outline" className="min-h-11" disabled={disabled} onClick={() => setOpen(true)}>
          <ImageIcon className="size-4" aria-hidden />
          {imageId ? t("editor.featured.change") : t("editor.featured.choose")}
        </Button>
        {renderMediaPicker({ open, onOpenChange: setOpen, onSelect: (item) => (setOpen(false), onChange(item.id)) })}
      </div>
    </details>
  );
}
