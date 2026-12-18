"use client";

import { useEffect, useMemo, useRef } from "react";
import { Camera, ImagePlus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";

/** Camera or gallery on the phone; the photo uploads when the update is sent (credit: the journalist). */
export function ComposerPhoto({ photo, onChange }: { photo: File | null; onChange: (photo: File | null) => void }) {
  const { t } = useTranslation();
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const pick = (input: HTMLInputElement | null) => {
    const file = input?.files?.[0];
    if (file) onChange(file);
    if (input) input.value = "";
  };

  if (photo && preview)
    return (
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- a local preview before upload */}
        <img src={preview} alt={t("liveEditor.composer.photoPreview")} className="size-16 rounded-md object-cover" />
        <Button type="button" variant="ghost" className="min-h-11" onClick={() => onChange(null)}>
          <X className="size-4" aria-hidden />
          {t("liveEditor.composer.removePhoto")}
        </Button>
      </div>
    );

  return (
    <div className="flex flex-wrap gap-2">
      <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(event) => pick(event.currentTarget)} />
      <input ref={gallery} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={(event) => pick(event.currentTarget)} />
      <Button type="button" variant="outline" className="min-h-11" onClick={() => camera.current?.click()}>
        <Camera className="size-4" aria-hidden />
        {t("liveEditor.composer.camera")}
      </Button>
      <Button type="button" variant="outline" className="min-h-11" onClick={() => gallery.current?.click()}>
        <ImagePlus className="size-4" aria-hidden />
        {t("liveEditor.composer.gallery")}
      </Button>
    </div>
  );
}
