"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Switch } from "@/shared/components/ui/switch";
import type { PermissionCatalogItemDto, PermissionGroupCatalogDto } from "@/shared/contracts/roles.contract";
import type { PermissionGroup } from "@/shared/vocabulary/permissions";
import { applyPermissionToggle } from "../utils/permission-toggle";
import { SensitivePermissionDialog } from "./sensitive-permission-dialog";

interface PermissionMatrixProps {
  groups: readonly PermissionGroupCatalogDto[];
  selected: readonly string[];
  disabled?: boolean;
  onChange: (nextPermissions: string[]) => void;
}

export function PermissionMatrix({ groups, selected, disabled = false, onChange }: PermissionMatrixProps) {
  const { t, i18n } = useTranslation();
  const [pendingSensitive, setPendingSensitive] = useState<PermissionCatalogItemDto | null>(null);
  const [autoNote, setAutoNote] = useState<string | null>(null);

  const isEn = i18n.language === "en";
  const selectedSet = new Set(selected);
  const labelOf = (item: PermissionCatalogItemDto) => (isEn ? item.nameEn : item.nameAr);
  const nameByKey = new Map(groups.flatMap((g) => g.permissions).map((p) => [p.key, labelOf(p)]));

  const commitToggle = (item: PermissionCatalogItemDto, checked: boolean) => {
    const result = applyPermissionToggle(groups, selected, item.key, checked);
    onChange(result.nextPermissions);
    if (result.autoAdded.length > 0) {
      setAutoNote(t("permissions.autoEnabledNote", { items: result.autoAdded.map(labelOf).join(", ") }));
    } else if (result.autoRemoved.length > 0) {
      setAutoNote(t("permissions.autoRemovedNote", { items: result.autoRemoved.map(labelOf).join(", ") }));
    } else {
      setAutoNote(null);
    }
  };

  const handleToggle = (item: PermissionCatalogItemDto, checked: boolean) => {
    if (disabled) return;
    if (checked && item.sensitive) {
      setPendingSensitive(item);
      return;
    }
    commitToggle(item, checked);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <ShieldCheck className="size-5 text-primary" aria-hidden />
          {t("permissions.matrixTitle")}
        </CardTitle>
        <CardDescription>{t("permissions.matrixSubtitle")}</CardDescription>
        {autoNote ? (
          <p className="rounded-md bg-primary-soft px-3 py-2 text-xs font-medium text-primary" role="status">
            {autoNote}
          </p>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-6">
        {groups.map((group) => (
          <section key={group.group} className="space-y-3">
            <h3 className="border-b border-border pb-1.5 text-sm font-semibold text-foreground">
              {t(`permissions.groups.${group.group as PermissionGroup}`)}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {group.permissions.map((item) => {
                const isChecked = selectedSet.has(item.key);
                const reqLabels = item.requires.map((k) => nameByKey.get(k) ?? k).join(", ");
                return (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card p-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-medium">{labelOf(item)}</span>
                        {item.sensitive ? (
                          <Badge variant="outline" className="border-warning text-warning">
                            {t("permissions.sensitiveBadge")}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">{isEn ? item.descriptionEn : item.descriptionAr}</p>
                      {item.requires.length > 0 ? (
                        <p className="text-xs text-muted-foreground">
                          {t("permissions.requiresLabel", { items: reqLabels })}
                        </p>
                      ) : null}
                    </div>
                    <Switch
                      checked={isChecked}
                      disabled={disabled}
                      aria-label={labelOf(item)}
                      onCheckedChange={(checked) => handleToggle(item, checked)}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </CardContent>

      <SensitivePermissionDialog
        permission={pendingSensitive}
        onCancel={() => setPendingSensitive(null)}
        onConfirm={() => {
          if (pendingSensitive) commitToggle(pendingSensitive, true);
          setPendingSensitive(null);
        }}
      />
    </Card>
  );
}
