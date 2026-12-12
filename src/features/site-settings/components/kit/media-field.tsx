"use client";

import { useState, type ReactNode } from "react";
import { ImageIcon, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { SettingsSlots } from "../../lib/settings-slots";

export type PickedMedia = { id: string; url: string | null };

interface MediaFieldProps extends Pick<SettingsSlots, "renderImagePicker"> {
  id: string;
  label: string;
  /** The chosen image's preview URL, or null while none is chosen. */
  value: PickedMedia | null;
  onChange: (value: PickedMedia | null) => void;
  /** Shown instead of the image when nothing is chosen, e.g. the letter mark. */
  placeholder?: ReactNode;
  hint?: string;
  error?: string;
}

/** An image from the media library (spec 08 §8.1). The picker comes from the page (features never import each other, ADR 011). */
export function MediaField({ id, label, value, onChange, placeholder, hint, error, renderImagePicker }: MediaFieldProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div id={`field-${id}`} tabIndex={-1} className="flex scroll-mt-28 flex-col gap-2 rounded-lg outline-none sm:col-span-2">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex flex-wrap items-center gap-3">
        {value?.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- media URLs are already sized and served by the CDN.
          <img src={value.url} alt="" className="size-16 shrink-0 rounded-lg border border-border object-contain" />
        ) : (
          (placeholder ?? (
            <span className="grid size-16 place-items-center rounded-lg bg-muted">
              <ImageIcon className="size-5 text-muted-foreground" aria-hidden />
            </span>
          ))
        )}
        <Button type="button" variant="outline" className="min-h-11" aria-invalid={Boolean(error)} onClick={() => setOpen(true)}>
          <ImageIcon className="size-4" aria-hidden />
          {value ? t("settings.form.media.change") : t("settings.form.media.choose")}
        </Button>
        {value ? (
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => onChange(null)}>
            <X className="size-4" aria-hidden />
            {t("settings.form.media.remove")}
          </Button>
        ) : null}
      </div>
      {error || hint ? <p className={error ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{error ?? hint}</p> : null}
      {renderImagePicker({ open, onOpenChange: setOpen, onSelect: (item) => (setOpen(false), onChange({ id: item.id, url: item.url })) })}
    </div>
  );
}
