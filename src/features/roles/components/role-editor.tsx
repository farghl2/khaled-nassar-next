"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Save, Trash2 } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { useDeleteRole, usePermissionsCatalog, useRoleDetail, useUpdateRole } from "../hooks/use-roles";
import { updateRoleFormSchema, type UpdateRoleFormValues } from "../schemas/role.schema";
import { PermissionMatrix } from "./permission-matrix";
import { RoleEditorSkeleton } from "./roles-skeleton";

export function RoleEditor({ roleId }: { roleId: string }) {
  const { t, i18n } = useTranslation();
  const { data: role, isPending: loadingRole } = useRoleDetail(roleId);
  const { data: groups, isPending: loadingPerms } = usePermissionsCatalog();
  const updateRole = useUpdateRole(roleId);
  const deleteRole = useDeleteRole(roleId);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const form = useForm<UpdateRoleFormValues>({
    resolver: zodResolver(updateRoleFormSchema),
    defaultValues: { nameAr: "", nameEn: "", descriptionAr: "", descriptionEn: "", permissions: [] },
  });

  useEffect(() => {
    if (!role) return;
    form.reset({
      nameAr: role.nameAr,
      nameEn: role.nameEn,
      descriptionAr: role.descriptionAr ?? "",
      descriptionEn: role.descriptionEn ?? "",
      permissions: [...role.permissions],
    });
  }, [role, form]);

  const permissions = useWatch({ control: form.control, name: "permissions" }) ?? [];

  if (loadingRole || loadingPerms || !role || !groups) return <RoleEditorSkeleton />;

  const isEn = i18n.language === "en";
  const displayName = isEn ? role.nameEn : role.nameAr;

  const onSubmit = (values: UpdateRoleFormValues) => {
    if (role.isFixed) return;
    const payload: Partial<UpdateRoleFormValues> = {};
    if (values.nameAr !== role.nameAr) payload.nameAr = values.nameAr;
    if (values.nameEn !== role.nameEn) payload.nameEn = values.nameEn;
    if ((values.descriptionAr ?? "") !== (role.descriptionAr ?? "")) payload.descriptionAr = values.descriptionAr || null;
    if ((values.descriptionEn ?? "") !== (role.descriptionEn ?? "")) payload.descriptionEn = values.descriptionEn || null;
    const prevSet = new Set(role.permissions);
    const nextList = values.permissions ?? [];
    const permsChanged = nextList.length !== role.permissions.length || nextList.some((p) => !prevSet.has(p));
    if (permsChanged) payload.permissions = nextList;

    if (Object.keys(payload).length === 0) {
      toast.info(t("roles.messages.noChanges"));
      return;
    }
    updateRole.mutate(payload);
  };

  return (
    <form className="space-y-6" onSubmit={form.handleSubmit(onSubmit)}>
      {role.isFixed ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted px-4 py-3 text-sm text-muted-foreground">
          <Lock className="size-4 shrink-0" aria-hidden />
          <span>{t("roles.ownerReadOnlyNote")}</span>
        </div>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-lg">{displayName}</CardTitle>
          <Badge variant={role.isFixed ? "default" : role.isSystem ? "secondary" : "outline"}>
            {role.isFixed ? t("roles.fixedBadge") : role.isSystem ? t("roles.systemBadge") : t("roles.customBadge")}
          </Badge>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="edit-name-ar">{t("roles.fields.nameAr")}</Label>
            <Input id="edit-name-ar" disabled={role.isFixed} {...form.register("nameAr")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-name-en">{t("roles.fields.nameEn")}</Label>
            <Input id="edit-name-en" className="ltr" disabled={role.isFixed} {...form.register("nameEn")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-desc-ar">{t("roles.fields.descriptionAr")}</Label>
            <Textarea id="edit-desc-ar" rows={2} disabled={role.isFixed} {...form.register("descriptionAr")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-desc-en">{t("roles.fields.descriptionEn")}</Label>
            <Textarea id="edit-desc-en" className="ltr" rows={2} disabled={role.isFixed} {...form.register("descriptionEn")} />
          </div>
        </CardContent>
      </Card>

      <PermissionMatrix
        groups={groups}
        selected={permissions}
        disabled={role.isFixed}
        onChange={(next) => form.setValue("permissions", next)}
      />

      {!role.isFixed ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="destructive"
            disabled={role.memberCount > 0 || deleteRole.isPending}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="size-4" aria-hidden />
            {deleteRole.isPending ? t("roles.actions.deleting") : t("roles.actions.delete")}
          </Button>
          <Button type="submit" disabled={updateRole.isPending}>
            <Save className="size-4" aria-hidden />
            {updateRole.isPending ? t("roles.actions.saving") : t("roles.actions.save")}
          </Button>
        </div>
      ) : null}

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("roles.deleteConfirm.title")}</DialogTitle>
            <DialogDescription>{t("roles.deleteConfirm.description", { name: displayName })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmDelete(false)}>
              {t("roles.actions.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteRole.isPending}
              onClick={() => {
                setConfirmDelete(false);
                deleteRole.mutate();
              }}
            >
              {t("roles.deleteConfirm.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
