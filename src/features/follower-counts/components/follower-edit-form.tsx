"use client";

import { useState, type FormEvent } from "react";
import { Save, Trash2, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard, TextField } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import type { FollowerCountDto } from "@/shared/contracts/analytics.contract";
import { useDeleteFollowerCount, useUpdateFollowerCount } from "../hooks/use-follower-counts";
import { readCount } from "./followers-form";

/** /dashboard/analytics/followers/[id]/edit: correct one count, or delete it after an in-page confirmation. */
export function FollowerEditForm({ row }: { row: FollowerCountDto }) {
  const { t } = useTranslation();
  const [text, setText] = useState(String(row.followers));
  const [error, setError] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const update = useUpdateFollowerCount(row.id);
  const remove = useDeleteFollowerCount(row.id);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = readCount(text);
    if (value === null || value === "invalid") return setError(t("followers.errors.number"));
    setError(undefined);
    update.mutate(value);
  };
  return (
    <div className="flex flex-col gap-4">
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <FormCard title={t("followers.correctTitle", { platform: t(`followers.platforms.${row.platform}`), day: row.recordedOn })} icon={<Users className="size-4 text-primary" aria-hidden />}>
          <TextField id="follower-count" label={t("followers.fields.followers")} value={text} onChange={setText} error={error} ltr />
        </FormCard>
        <Button type="submit" className="min-h-11 w-full sm:w-auto sm:self-start" disabled={update.isPending}>
          <Save className="size-4" aria-hidden />
          {update.isPending ? t("followers.saving") : t("followers.save")}
        </Button>
      </form>
      <Card className="border-destructive/40">
        <CardContent className="flex flex-col gap-3 pt-6">
          {confirming ? (
            <div className="flex flex-wrap items-center gap-2" role="alert">
              <p className="w-full text-sm font-semibold">{t("followers.deleteConfirm")}</p>
              <Button variant="destructive" className="min-h-11" disabled={remove.isPending} onClick={() => remove.mutate(undefined)}>
                {t("followers.deleteYes")}
              </Button>
              <Button variant="outline" className="min-h-11" onClick={() => setConfirming(false)}>
                {t("followers.cancel")}
              </Button>
            </div>
          ) : (
            <Button variant="outline" className="min-h-11 w-fit text-destructive" onClick={() => setConfirming(true)}>
              <Trash2 className="size-4" aria-hidden />
              {t("followers.delete")}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
