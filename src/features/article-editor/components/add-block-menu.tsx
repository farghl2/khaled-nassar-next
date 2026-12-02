"use client";

import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { ADDABLE_BLOCKS, type AddableBlock } from "../lib/rich-text";

/** One "+ Add block" menu with a label and a line of help per block, not a row of unlabelled buttons (A-ART-12). */
export function AddBlockMenu({ onAdd }: { onAdd: (type: AddableBlock) => void }) {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" className="min-h-11 self-start">
          <Plus className="size-4" aria-hidden />
          {t("editor.actions.addBlock")}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        {ADDABLE_BLOCKS.map((type) => (
          <DropdownMenuItem key={type} className="flex min-h-11 flex-col items-start gap-0.5" onSelect={() => onAdd(type)}>
            <span className="font-semibold">{t(`editor.blocks.${type}.label`)}</span>
            <span className="text-xs text-muted-foreground">{t(`editor.blocks.${type}.help`)}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
