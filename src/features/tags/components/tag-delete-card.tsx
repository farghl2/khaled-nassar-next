"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import type { TagAdminDto } from "@/shared/contracts/tags.contract";
import { useDeleteTag } from "../hooks/use-tags";

/** Delete with an in-page confirmation, saying how many articles lose the tag (A-FORM-01). */
export function TagDeleteCard({ tag }: { tag: TagAdminDto }) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteTag(tag.id);
  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base text-destructive">
          <Trash2 className="size-4" aria-hidden />
          {t("taxonomy.tags.delete.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">{t("taxonomy.tags.delete.description", { count: tag.articleCount.total })}</p>
        {confirming ? (
          <div className="flex flex-wrap items-center gap-2" role="alert">
            <p className="w-full text-sm font-semibold">{t("taxonomy.tags.delete.confirm")}</p>
            <Button variant="destructive" className="min-h-11" disabled={remove.isPending} onClick={() => remove.mutate()}>
              {t("taxonomy.tags.delete.confirmButton")}
            </Button>
            <Button variant="outline" className="min-h-11" onClick={() => setConfirming(false)}>
              {t("taxonomy.tags.delete.cancel")}
            </Button>
          </div>
        ) : (
          <Button variant="outline" className="min-h-11 w-fit text-destructive" onClick={() => setConfirming(true)}>
            <Trash2 className="size-4" aria-hidden />
            {t("taxonomy.tags.delete.button")}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
