"use client";

import { useState } from "react";
import { Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { useUploadMedia } from "../hooks/use-upload-media";
import { createMediaDetailsSchema } from "../schemas/media-details.schema";
import { MediaUploadCard } from "./media-upload-card";
import { MediaUploadDropzone } from "./media-upload-dropzone";

export function MediaUploadView() {
  const { t } = useTranslation();
  const [isPrivate, setIsPrivate] = useState(false);
  const [isSavingAll, setIsSavingAll] = useState(false);
  const { items, addFiles, updateDetails, removeItem, uploadSingle } = useUploadMedia();

  const pendingItems = items.filter((item) => item.phase === "queued" || item.phase === "failed");

  const handleSaveAll = async () => {
    const validItems = pendingItems.filter((item) => {
      const schema = createMediaDetailsSchema(item.isPrivate ? "private" : "public", item.kind);
      const parsed = schema.safeParse(item.details);
      if (!parsed.success) {
        toast.error(t("media.fields.creditRequiredError"));
        return false;
      }
      return true;
    });

    if (validItems.length === 0) return;
    setIsSavingAll(true);
    try {
      let successCount = 0;
      for (const item of validItems) {
        const res = await uploadSingle(item, item.details);
        if (res) successCount += 1;
      }
      if (successCount > 0 && successCount === validItems.length) {
        toast.success(t("media.messages.uploadedAll"));
      }
    } finally {
      setIsSavingAll(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <MediaUploadDropzone
        isPrivate={isPrivate}
        onPrivateChange={setIsPrivate}
        onFilesSelected={(files) => addFiles(files, isPrivate)}
      />

      {items.length > 0 ? (
        <div className="flex flex-col gap-4">
          {items.map((item) => (
            <MediaUploadCard
              key={item.localId}
              item={item}
              onDetailsChange={updateDetails}
              onUploadSingle={(target, values) => void uploadSingle(target, values)}
              onRemove={removeItem}
            />
          ))}
        </div>
      ) : null}

      {pendingItems.length > 1 ? (
        <div data-action-bar className="sticky bottom-(--dashboard-bottom-bar) z-10 -mx-4 flex justify-end border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
          <Button type="button" disabled={isSavingAll} onClick={() => void handleSaveAll()}>
            <Upload className="size-4" aria-hidden />
            {isSavingAll ? t("media.actions.savingAll") : t("media.actions.saveAll")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
