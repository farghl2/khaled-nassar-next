"use client";

import { useState, type DragEvent } from "react";
import { ImageUp } from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { VARIANTS } from "@/shared/lib/motion";
import { reportError } from "@/shared/lib/report-error";
import { cn } from "@/shared/utils/cn";
import { QUICK_IMAGE_ACCEPT, QUICK_IMAGE_MAX_BYTES } from "../hooks/use-quick-image-upload";
import { detectMediaKind } from "../hooks/use-upload-media";

interface ImageDropZoneProps {
  onFile: (file: File) => void;
}

/**
 * The first thing in the image picker: drop a photo, or tap to choose one from the device.
 * The whole zone is a label around a hidden file input, so click, tap, keyboard and drag all work.
 */
export function ImageDropZone({ onFile }: ImageDropZoneProps) {
  const { t } = useTranslation();
  const [isDragging, setIsDragging] = useState(false);

  const take = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (detectMediaKind(file.type) !== "image") {
      reportError(new Error(t("media.quickUpload.notImage")), { source: "ImageDropZone" });
      return;
    }
    if (file.size > QUICK_IMAGE_MAX_BYTES) {
      reportError(new Error(t("media.quickUpload.tooBig")), { source: "ImageDropZone" });
      return;
    }
    onFile(file);
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    take(event.dataTransfer.files);
  };

  const state = isDragging ? "dragging" : "idle";

  return (
    <motion.label
      variants={VARIANTS.dropZone}
      animate={state}
      whileHover="dragging"
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(event) => {
        // Moving over the zone's own icon or text also fires dragleave; only leaving the zone counts.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
      }}
      onDrop={onDrop}
      className={cn(
        "group flex min-h-44 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition-colors",
        "focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
        isDragging ? "border-primary bg-primary-soft" : "border-border bg-card hover:border-primary hover:bg-primary-soft/50",
      )}
    >
      <motion.span variants={VARIANTS.dropIcon} animate={state} className="grid size-14 place-items-center rounded-full bg-primary-soft text-primary">
        <ImageUp className="size-7" aria-hidden />
      </motion.span>
      <span className="space-y-1">
        <span className="block text-base font-semibold text-foreground">{isDragging ? t("media.quickUpload.dropNow") : t("media.quickUpload.title")}</span>
        <span className="block text-sm text-muted-foreground">{t("media.quickUpload.hint")}</span>
      </span>
      <input
        type="file"
        accept={QUICK_IMAGE_ACCEPT}
        className="sr-only"
        aria-label={t("media.quickUpload.title")}
        onChange={(event) => {
          take(event.target.files);
          event.target.value = "";
        }}
      />
    </motion.label>
  );
}
