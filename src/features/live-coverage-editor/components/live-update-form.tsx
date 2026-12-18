"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard, TextField } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Switch } from "@/shared/components/ui/switch";
import type { LiveUpdateDto } from "@/shared/contracts/live.contract";
import { useEditLiveUpdate, useLiveCoverage } from "../hooks/use-live";
import { LIVE_LIMITS } from "../lib/live-time";

/** /dashboard/live/[id]/updates/[updateId]/edit: text, Key, remove the photo. Readers see "تحدّث" after. */
export function LiveUpdateForm({ id, updateId }: { id: string; updateId: string }) {
  const { t } = useTranslation();
  const { data, isPending } = useLiveCoverage(id);
  if (isPending) return <Skeleton className="h-64 w-full" />;
  const update = data?.updates.find((candidate) => candidate.id === updateId);
  if (!data || data.status !== "live" || !update)
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm text-muted-foreground">{data?.status === "live" ? t("liveEditor.errors.LIVE_UPDATE_NOT_FOUND") : t("liveEditor.console.ended")}</p>
        <Button asChild variant="outline" className="min-h-11">
          <Link href={`/dashboard/live/${id}`}>{t("liveEditor.console.back")}</Link>
        </Button>
      </div>
    );
  return <UpdateFields coverageId={id} update={update} />;
}

function UpdateFields({ coverageId, update }: { coverageId: string; update: LiveUpdateDto }) {
  const { t } = useTranslation();
  const router = useRouter();
  const save = useEditLiveUpdate(coverageId, update.id);
  const [text, setText] = useState(update.text);
  const [isKey, setIsKey] = useState(update.isKey);
  const [keepImage, setKeepImage] = useState(Boolean(update.image));
  const empty = text.trim().length === 0;

  const submit = () => {
    if (empty) return;
    const body = { text: text.trim(), isKey, ...(update.image && !keepImage ? { imageId: null } : {}) };
    save.mutate(body, { onSuccess: () => router.push(`/dashboard/live/${coverageId}`) });
  };

  return (
    <FormCard title={t("liveEditor.update.formTitle")} icon={<Pencil className="size-4" aria-hidden />}>
      <div className="sm:col-span-2">
        <TextField id="live-edit-text" multiline label={t("liveEditor.composer.textLabel")} value={text} onChange={(value) => setText(value.slice(0, LIVE_LIMITS.text))} error={empty ? t("liveEditor.update.textRequired") : undefined} hint={`${text.length}/${LIVE_LIMITS.text}`} />
      </div>
      <div className="flex min-h-11 items-center justify-between gap-3 sm:col-span-2">
        <Label htmlFor="live-edit-key">{t("liveEditor.composer.key")}</Label>
        <Switch id="live-edit-key" checked={isKey} onCheckedChange={setIsKey} />
      </div>
      {update.image && keepImage ? (
        <div className="flex items-center gap-3 sm:col-span-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- media CDN URL with its own sizes */}
          <img src={update.image.url} alt={update.image.alt ?? ""} className="size-16 rounded-md object-cover" />
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setKeepImage(false)}>
            <X className="size-4" aria-hidden />
            {t("liveEditor.composer.removePhoto")}
          </Button>
        </div>
      ) : null}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="button" className="min-h-11" disabled={empty || save.isPending} onClick={submit}>
          {t("liveEditor.save")}
        </Button>
        <Button asChild variant="ghost" className="min-h-11">
          <Link href={`/dashboard/live/${coverageId}`}>{t("liveEditor.cancel")}</Link>
        </Button>
      </div>
    </FormCard>
  );
}
