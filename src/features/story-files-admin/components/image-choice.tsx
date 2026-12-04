"use client";

import { useState } from "react";
import { ImageIcon, X } from "lucide-react";
import Image from "next/image";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { StoryFileImageDto } from "@/shared/contracts/story-files.contract";
import type { StoryFileSlots } from "../lib/story-file-slots";

/** The file image from the media library (spec 05 §8 "Image"); the credit comes from the media item. */
export function ImageChoice({ imageId, image, onChange, renderImagePicker, error, canRemove = true }: { imageId: string | null; image?: StoryFileImageDto | null; onChange: (imageId: string | null) => void; error?: string; canRemove?: boolean } & Pick<StoryFileSlots, "renderImagePicker">) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-3 sm:col-span-2" id="file-imageId" tabIndex={-1}>
      {imageId ? (
        <div className="flex items-center gap-3 rounded-md bg-muted p-3 text-sm">
          {image ? <Image src={image.url} alt={(i18n.language === "en" ? image.altEn : image.altAr) ?? ""} width={96} height={64} className="h-16 w-24 shrink-0 rounded object-cover" /> : <ImageIcon className="size-4" aria-hidden />}
          <div className="min-w-0 flex-1">
            <p>{t("storyFiles.image.chosen")}</p>
            {image?.credit ? <p className="truncate text-xs text-muted-foreground">{t("storyFiles.image.credit", { credit: image.credit })}</p> : null}
          </div>
          {canRemove ? (
            <Button type="button" variant="ghost" size="icon" className="size-11 sm:size-8" aria-label={t("storyFiles.image.remove")} onClick={() => onChange(null)}>
              <X className="size-4" aria-hidden />
            </Button>
          ) : null}
        </div>
      ) : null}
      <Button type="button" variant="outline" className="min-h-11 self-start" onClick={() => setOpen(true)}>
        <ImageIcon className="size-4" aria-hidden />
        {imageId ? t("storyFiles.image.change") : t("storyFiles.image.choose")}
      </Button>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      {renderImagePicker({ open, onOpenChange: setOpen, onSelect: (item) => (setOpen(false), onChange(item.id)) })}
    </div>
  );
}
