"use client";

import { useRef, useState, type DragEvent } from "react";
import { UploadCloud } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/shared/utils/cn";

interface MediaUploadDropzoneProps {
  isPrivate: boolean;
  onPrivateChange: (value: boolean) => void;
  onFilesSelected: (files: File[]) => void;
}

export function MediaUploadDropzone({ isPrivate, onPrivateChange, onFilesSelected }: MediaUploadDropzoneProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) onFilesSelected(files);
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-8 text-center transition-colors",
          isDragging ? "border-primary bg-primary-soft/40" : "border-border bg-card",
        )}
      >
        <UploadCloud className="size-10 text-primary" aria-hidden />
        <div className="space-y-1">
          <p className="text-base font-medium text-foreground">{t("media.upload.dropzoneTitle")}</p>
          <p className="text-xs text-muted-foreground">{t("media.upload.dropzoneHint")}</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif,image/gif,audio/*,application/pdf,.doc,.docx"
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            if (files.length > 0) onFilesSelected(files);
            e.target.value = "";
          }}
        />
        <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
          {t("media.actions.chooseFiles")}
        </Button>
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
        <Checkbox checked={isPrivate} onCheckedChange={(checked) => onPrivateChange(Boolean(checked))} />
        <Label className="cursor-pointer font-normal">{t("media.upload.privateLabel")}</Label>
      </label>
    </div>
  );
}
