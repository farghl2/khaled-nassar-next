"use client";

import { useState } from "react";
import Image from "next/image";
import { Check, ImageIcon, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { CoverImageDto } from "@/shared/contracts/works.contract";
import { COVER_HUES } from "@/shared/vocabulary/works";
import type { WorksSlots } from "../lib/work-values";

/** The cover from the media library, or the generated cover's colour (spec 10 §8; automatic from the title when not chosen). */
export function CoverChoice({ coverId, cover, hue, onCover, onHue, renderImagePicker, error }: { coverId: string | null; cover?: CoverImageDto | null; hue: number | null; onCover: (id: string | null) => void; onHue: (hue: number | null) => void; error?: string } & WorksSlots) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-3 sm:col-span-2" id="work-coverMediaId" tabIndex={-1}>
      {coverId ? (
        <div className="flex items-center gap-3 rounded-md bg-muted p-3 text-sm">
          {cover ? <Image src={cover.url} alt="" width={48} height={72} className="h-18 w-12 shrink-0 rounded object-cover" /> : <ImageIcon className="size-4" aria-hidden />}
          <p className="min-w-0 flex-1">{t("worksAdmin.cover.chosen")}</p>
          <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={t("worksAdmin.cover.remove")} onClick={() => onCover(null)}>
            <X className="size-4" aria-hidden />
          </Button>
        </div>
      ) : (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">{t("worksAdmin.cover.colour")}</legend>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="min-h-11" aria-pressed={hue === null} onClick={() => onHue(null)}>
              {t("worksAdmin.cover.auto")}
            </Button>
            {COVER_HUES.map((value) => (
              <button key={value} type="button" aria-pressed={hue === value} aria-label={t("worksAdmin.cover.hue", { value })} onClick={() => onHue(value)} className="flex size-11 items-center justify-center rounded-md text-white" style={{ background: `hsl(${value} 45% 38%)` }}>
                {hue === value ? <Check className="size-4" aria-hidden /> : null}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <Button type="button" variant="outline" className="min-h-11 self-start" onClick={() => setOpen(true)}>
        <ImageIcon className="size-4" aria-hidden />
        {coverId ? t("worksAdmin.cover.change") : t("worksAdmin.cover.choose")}
      </Button>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      {renderImagePicker({
        open,
        onOpenChange: setOpen,
        onSelect: (item) => {
          setOpen(false);
          onCover(item.id);
        },
      })}
    </div>
  );
}
