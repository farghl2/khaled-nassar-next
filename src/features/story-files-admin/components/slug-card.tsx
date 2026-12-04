"use client";

import { useState } from "react";
import { Link2, Save, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import type { StoryFileEditorViewDto } from "@/shared/contracts/story-files.contract";
import { useFieldErrors } from "../hooks/use-field-errors";
import { useFileMutation } from "../hooks/use-story-files";
import { storyFilesService } from "../services/story-files.service";
import { StoryFileSlugInput } from "./story-file-slug-input";

/** The file's address. On a file that was public the old link redirects, so the change asks first. */
export function SlugCard({ file }: { file: StoryFileEditorViewDto }) {
  const { t } = useTranslation();
  const [slug, setSlug] = useState(file.slug ?? "");
  const [confirming, setConfirming] = useState(false);
  const change = useFileMutation(file.id, (confirmRedirect: boolean) => storyFilesService.changeSlug(file.id, { slug: slug.trim(), confirmRedirect }), "storyFiles.toasts.saved");
  const errors = useFieldErrors(change.error);
  const wasPublic = file.activatedAt !== null && Boolean(file.slug);
  const changed = slug.trim() !== (file.slug ?? "") && slug.trim() !== "";

  const save = () => {
    if (wasPublic && !confirming) return setConfirming(true);
    change.mutate(wasPublic, { onSuccess: () => setConfirming(false) });
  };

  return (
    <FormCard title={t("storyFiles.cards.address")} icon={<Link2 className="size-4 text-primary" aria-hidden />}>
      <StoryFileSlugInput id="file-slug" value={slug} onChange={(next) => (setSlug(next), setConfirming(false))} fileId={file.id} savedSlug={file.slug} error={errors.slug} />
      {confirming ? (
        <p className="flex items-start gap-2 rounded-md bg-warning-soft p-3 text-sm text-warning sm:col-span-2" role="alert">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("storyFiles.slug.redirectWarning")}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button type="button" className="min-h-11" disabled={!changed || change.isPending} onClick={save}>
          <Save className="size-4" aria-hidden />
          {confirming ? t("storyFiles.slug.confirm") : t("storyFiles.slug.save")}
        </Button>
        {confirming ? (
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setConfirming(false)}>{t("storyFiles.cancel")}</Button>
        ) : null}
      </div>
    </FormCard>
  );
}
