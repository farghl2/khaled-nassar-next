"use client";

import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { VARIANTS } from "@/shared/lib/motion";
import { useQuickImageUpload } from "../hooks/use-quick-image-upload";
import type { MediaItem } from "../types/media.types";
import { ImageDropZone } from "./image-drop-zone";
import { QuickUploadDetails } from "./quick-upload-details";
import { UploadProgress } from "./upload-progress";

interface QuickImageUploadProps {
  onReady: (item: MediaItem) => void;
}

/** Upload-first half of the image picker: drop, add the credit, upload, wait until ready, use it. */
export function QuickImageUpload({ onReady }: QuickImageUploadProps) {
  const { t } = useTranslation();
  const upload = useQuickImageUpload(onReady);
  const { step, previewUrl, file } = upload;
  const busyLabel = step === "uploading" ? t("media.quickUpload.uploading", { percent: upload.progress }) : t("media.quickUpload.processing");

  if (step === "pick") {
    return (
      <motion.div variants={VARIANTS.step} initial="hidden" animate="visible">
        <ImageDropZone onFile={upload.choose} />
      </motion.div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <motion.figure variants={VARIANTS.pop} initial="hidden" animate="visible" className="relative overflow-hidden rounded-xl border border-border bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL of the file being uploaded */}
        <img src={previewUrl ?? undefined} alt={t("media.quickUpload.preview")} className="aspect-video w-full object-cover" />
        <figcaption className="truncate border-t border-border bg-card px-3 py-2 text-xs text-muted-foreground ltr">{file?.name}</figcaption>
        <AnimatePresence>
          {step === "ready" ? (
            <motion.span key="ready" variants={VARIANTS.pop} initial="hidden" animate="visible" className="absolute inset-0 grid place-items-center bg-background/70">
              <span className="flex items-center gap-2 rounded-full bg-success-soft px-4 py-2 font-semibold text-success">
                <CheckCircle2 className="size-5" aria-hidden />
                {t("media.quickUpload.ready")}
              </span>
            </motion.span>
          ) : null}
        </AnimatePresence>
      </motion.figure>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step === "uploading" || step === "processing" ? "busy" : step} variants={VARIANTS.step} initial="hidden" animate="visible" exit="exit">
          {step === "details" ? <QuickUploadDetails initialValues={upload.details} onSubmit={upload.upload} onChooseAnother={upload.reset} /> : null}
          {step === "uploading" || step === "processing" ? (
            <div role="status" className="space-y-2">
              <UploadProgress value={step === "processing" ? 100 : upload.progress} label={busyLabel} />
              <p className="flex items-center gap-2 text-sm text-foreground">
                <Loader2 className="size-4 animate-spin text-primary motion-reduce:animate-none" aria-hidden />
                {busyLabel}
              </p>
              {step === "processing" ? <p className="text-xs text-muted-foreground">{t("media.quickUpload.processingHint")}</p> : null}
            </div>
          ) : null}
          {step === "failed" ? (
            <div role="alert" className="flex flex-col gap-3 rounded-lg bg-destructive-soft p-3 text-sm text-destructive">
              <p className="flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" aria-hidden />
                {upload.error ?? t("media.quickUpload.failed")}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-8" onClick={() => upload.upload(upload.details)}>
                  <RefreshCw className="size-3.5" aria-hidden />
                  {t("media.quickUpload.retry")}
                </Button>
                <Button type="button" size="sm" variant="ghost" className="min-h-11 sm:min-h-8" onClick={upload.reset}>
                  {t("media.quickUpload.chooseAnother")}
                </Button>
              </div>
            </div>
          ) : null}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
