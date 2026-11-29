"use client";

import { AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import type { PermissionCatalogItemDto } from "@/shared/contracts/roles.contract";

interface SensitivePermissionDialogProps {
  permission: PermissionCatalogItemDto | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function SensitivePermissionDialog({ permission, onConfirm, onCancel }: SensitivePermissionDialogProps) {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language === "en";
  const name = permission ? (isEn ? permission.nameEn : permission.nameAr) : "";
  const detail = permission ? (isEn ? permission.descriptionEn : permission.descriptionAr) : "";

  return (
    <Dialog open={Boolean(permission)} onOpenChange={(open) => (!open ? onCancel() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-warning" aria-hidden />
            {t("permissions.sensitiveConfirm.title")}
          </DialogTitle>
          <DialogDescription>
            {t("permissions.sensitiveConfirm.description", { name, detail })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>
            {t("roles.actions.cancel")}
          </Button>
          <Button type="button" onClick={onConfirm}>
            {t("permissions.sensitiveConfirm.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
