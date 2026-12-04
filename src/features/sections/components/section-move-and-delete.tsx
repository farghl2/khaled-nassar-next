"use client";

import { useState } from "react";
import { MoveRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import type { SectionAdminDto } from "@/shared/contracts/sections.contract";
import { useMoveAndDeleteSection, useSections } from "../hooks/use-sections";

/** "Move all articles to … and delete" (spec 04 §2.6 B), with its own in-page confirmation. */
export function SectionMoveAndDelete({ section }: { section: SectionAdminDto }) {
  const { t, i18n } = useTranslation();
  const { data: sections = [] } = useSections();
  const [targetId, setTargetId] = useState("");
  const [confirming, setConfirming] = useState(false);
  const move = useMoveAndDeleteSection(section.id);
  const others = sections.filter((other) => other.id !== section.id);
  const name = (item: SectionAdminDto) => (i18n.language === "en" ? item.nameEn : item.nameAr);
  const target = others.find((other) => other.id === targetId);

  if (others.length === 0) return <p className="text-sm text-muted-foreground">{t("taxonomy.sections.delete.noTarget")}</p>;

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-3">
      <p className="text-sm font-semibold">{t("taxonomy.sections.delete.moveTitle")}</p>
      <div className="space-y-1.5">
        <Label htmlFor="move-target">{t("taxonomy.sections.delete.moveTarget")}</Label>
        <Select value={targetId} onValueChange={(value) => { setTargetId(value); setConfirming(false); }}>
          <SelectTrigger id="move-target" className="min-h-11 w-full sm:w-72">
            <SelectValue placeholder={t("placeholders.select", { field: t("taxonomy.sections.delete.moveTarget") })} />
          </SelectTrigger>
          <SelectContent>
            {others.map((other) => (
              <SelectItem key={other.id} value={other.id}>{name(other)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {confirming && target ? (
        <div className="flex flex-wrap items-center gap-2" role="alert">
          <p className="w-full text-sm font-semibold">{t("taxonomy.sections.delete.moveConfirm", { total: section.articleCount.total, target: name(target) })}</p>
          <Button variant="destructive" className="min-h-11" disabled={move.isPending} onClick={() => move.mutate(target.id)}>
            {t("taxonomy.sections.delete.confirmButton")}
          </Button>
          <Button variant="outline" className="min-h-11" onClick={() => setConfirming(false)}>{t("taxonomy.sections.delete.cancel")}</Button>
        </div>
      ) : (
        <Button variant="outline" className="min-h-11 w-fit text-destructive" disabled={!target} onClick={() => setConfirming(true)}>
          <MoveRight className="size-4 rtl:rotate-180" aria-hidden />
          {t("taxonomy.sections.delete.moveButton")}
        </Button>
      )}
    </div>
  );
}
