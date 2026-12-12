"use client";

import { useTranslation } from "react-i18next";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";

interface HideFromSearchCardProps {
  hidden: boolean;
  /** As saved: typing the site name is needed only to turn hiding on (F-J32). */
  savedHidden: boolean;
  onChange: (hidden: boolean) => void;
  confirmation: string;
  onConfirmationChange: (value: string) => void;
  error?: string;
}

/** The danger card: hide the whole site from search engines, confirmed by typing the site name (spec 08 §8.1). */
export function HideFromSearchCard({ hidden, savedHidden, onChange, confirmation, onConfirmationChange, error }: HideFromSearchCardProps) {
  const { t } = useTranslation();
  const needsConfirmation = hidden && !savedHidden;
  return (
    <div id="field-hideFromSearch" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-3 rounded-lg border border-destructive/40 p-4 outline-none sm:col-span-2">
      <p className="text-sm text-muted-foreground">{t("settings.seo.hide.note")}</p>
      <div className="flex items-center gap-2">
        <Switch size="touch" id="hide-from-search" checked={hidden} onCheckedChange={onChange} aria-describedby="hide-from-search-state" />
        <Label htmlFor="hide-from-search" id="hide-from-search-state" className={hidden ? "font-semibold text-destructive" : undefined}>
          {hidden ? t("settings.seo.hide.hiddenNow") : t("settings.seo.hide.visible")}
        </Label>
      </div>
      {needsConfirmation ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="hide-confirmation">{t("settings.seo.hide.confirm")}</Label>
          <Input
            id="hide-confirmation"
            className="min-h-11"
            dir="auto"
            autoComplete="off"
            value={confirmation}
            onChange={(event) => onConfirmationChange(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby="hide-confirmation-note"
          />
          <p id="hide-confirmation-note" className={error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
            {error ?? t("settings.seo.hide.confirmHint")}
          </p>
        </div>
      ) : null}
    </div>
  );
}
