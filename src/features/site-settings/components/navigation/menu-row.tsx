"use client";

import { useState } from "react";
import { AlertTriangle, Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { MenuItemDto } from "@/shared/contracts/site-settings.contract";
import { Button } from "@/shared/components/ui/button";
import { Switch } from "@/shared/components/ui/switch";
import { isRemovable } from "../../lib/navigation";
import { BilingualField } from "../kit/bilingual-field";

interface MenuRowProps {
  item: MenuItemDto;
  name: string;
  /** Points to a deleted section: hidden on the site already. */
  flagged: boolean;
  onChange: (item: MenuItemDto) => void;
  onRemove: () => void;
}

/** One menu row: its name, a show switch, its own label per language, and Remove for added items. */
export function MenuRow({ item, name, flagged, onChange, onRemove }: MenuRowProps) {
  const { t } = useTranslation();
  const [renaming, setRenaming] = useState(item.label.ar !== "" || item.label.en !== "");
  const kind = item.kind === "builtin" ? null : t(`settings.navigation.kinds.${item.kind}`);
  return (
    <div className="flex flex-col gap-2 py-1">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
          <Switch size="touch" checked={item.visible} onCheckedChange={(visible) => onChange({ ...item, visible })} aria-label={t("settings.navigation.show", { name })} />
        </label>
        <span className={item.visible ? "font-medium" : "font-medium text-muted-foreground"}>{name}</span>
        {kind ? <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{kind}</span> : null}
        {flagged ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">
            <AlertTriangle className="size-3" aria-hidden />
            {t("settings.navigation.flagged")}
          </span>
        ) : null}
        <span className="ms-auto flex items-center">
          <Button type="button" variant="ghost" size="icon" className="size-11 sm:size-11" aria-expanded={renaming} aria-label={t("settings.navigation.rename", { name })} onClick={() => setRenaming((open) => !open)}>
            <Pencil className="size-4" aria-hidden />
          </Button>
          {isRemovable(item) ? (
            <Button type="button" variant="ghost" size="icon" className="size-11 sm:size-11 text-destructive" aria-label={t("settings.navigation.remove", { name })} onClick={onRemove}>
              <Trash2 className="size-4" aria-hidden />
            </Button>
          ) : null}
        </span>
      </div>
      {renaming ? (
        <BilingualField
          id={`label-${item.id}`}
          label={t("settings.navigation.ownLabel")}
          value={item.label}
          onChange={(label) => onChange({ ...item, label })}
          max={40}
          optional={item.kind !== "link"}
          hint={item.kind === "link" ? t("settings.navigation.linkLabelHint") : t("settings.navigation.ownLabelHint")}
        />
      ) : null}
    </div>
  );
}
