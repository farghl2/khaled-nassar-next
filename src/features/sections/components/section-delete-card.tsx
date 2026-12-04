"use client";

import { useState } from "react";
import { Trash2, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import type { SectionAdminDto } from "@/shared/contracts/sections.contract";
import { useDeleteSection } from "../hooks/use-sections";
import { SectionMoveAndDelete } from "./section-move-and-delete";

/** Delete with an in-page confirmation (A-FORM-01); while articles use the section, plain delete is disabled and "move, then delete" is offered. */
export function SectionDeleteCard({ section }: { section: SectionAdminDto }) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteSection(section.id);
  const { total, publishedAr, publishedEn } = section.articleCount;

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base text-destructive">
          <Trash2 className="size-4" aria-hidden />
          {t("taxonomy.sections.delete.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {total > 0 ? (
          <p className="flex items-start gap-2 rounded-md bg-warning-soft p-3 text-sm text-foreground">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            {t("taxonomy.sections.delete.blocked", { total, ar: publishedAr, en: publishedEn })}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">{t("taxonomy.sections.delete.description")}</p>
        )}
        {confirming ? (
          <div className="flex flex-wrap items-center gap-2" role="alert">
            <p className="w-full text-sm font-semibold">{t("taxonomy.sections.delete.confirm")}</p>
            <Button variant="destructive" className="min-h-11" disabled={remove.isPending} onClick={() => remove.mutate()}>
              {t("taxonomy.sections.delete.confirmButton")}
            </Button>
            <Button variant="outline" className="min-h-11" onClick={() => setConfirming(false)}>
              {t("taxonomy.sections.delete.cancel")}
            </Button>
          </div>
        ) : (
          <Button variant="outline" className="min-h-11 w-fit text-destructive" disabled={total > 0} onClick={() => setConfirming(true)}>
            <Trash2 className="size-4" aria-hidden />
            {t("taxonomy.sections.delete.button")}
          </Button>
        )}
        {total > 0 ? <SectionMoveAndDelete section={section} /> : null}
      </CardContent>
    </Card>
  );
}
