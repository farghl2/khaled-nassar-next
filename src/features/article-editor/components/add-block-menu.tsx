"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/shared/components/ui/drawer";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { useIsPhone } from "../hooks/use-is-phone";
import { ADDABLE_BLOCKS, type AddableBlock } from "../lib/rich-text";

/**
 * One "+ Add block" menu with a label and a line of help per block, not a row of unlabelled buttons
 * (A-ART-12). On phones it opens as a bottom sheet, within reach of the thumb.
 */
export function AddBlockMenu({ onAdd }: { onAdd: (type: AddableBlock) => void }) {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const [open, setOpen] = useState(false);
  const trigger = (
    <Button type="button" variant="outline" className="min-h-11 self-start" onClick={isPhone ? () => setOpen(true) : undefined}>
      <Plus className="size-4" aria-hidden />
      {t("editor.actions.addBlock")}
    </Button>
  );
  const item = (type: AddableBlock) => (
    <>
      <span className="font-semibold">{t(`editor.blocks.${type}.label`)}</span>
      <span className="text-xs text-muted-foreground">{t(`editor.blocks.${type}.help`)}</span>
    </>
  );

  if (isPhone) {
    return (
      <>
        {trigger}
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerContent className="max-h-[85dvh] px-4 pb-6">
            <DrawerHeader className="px-0">
              <DrawerTitle>{t("editor.actions.addBlock")}</DrawerTitle>
              <DrawerDescription className="sr-only">{t("editor.hints.addBlock")}</DrawerDescription>
            </DrawerHeader>
            <ul className="flex flex-col overflow-y-auto">
              {ADDABLE_BLOCKS.map((type) => (
                <li key={type}>
                  <button
                    type="button"
                    className="flex min-h-12 w-full flex-col items-start gap-0.5 rounded-md px-2 py-2 text-start hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                    onClick={() => {
                      setOpen(false);
                      onAdd(type);
                    }}
                  >
                    {item(type)}
                  </button>
                </li>
              ))}
            </ul>
          </DrawerContent>
        </Drawer>
      </>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        {ADDABLE_BLOCKS.map((type) => (
          <DropdownMenuItem key={type} className="flex min-h-11 flex-col items-start gap-0.5" onSelect={() => onAdd(type)}>
            {item(type)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
