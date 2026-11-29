"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Textarea } from "@/shared/components/ui/textarea";
import { useErrorStore } from "@/shared/stores/error.store";
import { useCreateRole, usePermissionsCatalog, useRolesList } from "../hooks/use-roles";
import { createRoleFormSchema, type CreateRoleFormValues } from "../schemas/role.schema";
import { PermissionMatrix } from "./permission-matrix";
import { RoleEditorSkeleton } from "./roles-skeleton";

const EMPTY_SOURCE = "__empty__";

export function RoleNewForm() {
  const { t, i18n } = useTranslation();
  const { data: groups, isPending: loadingPerms } = usePermissionsCatalog();
  const { data: roles, isPending: loadingRoles } = useRolesList();
  const createRole = useCreateRole();
  const fieldErrors = useErrorStore((s) => s.latestError?.fieldErrors);

  const form = useForm<CreateRoleFormValues>({
    resolver: zodResolver(createRoleFormSchema),
    defaultValues: { nameAr: "", nameEn: "", descriptionAr: "", descriptionEn: "", permissions: [] },
  });

  const permissions = useWatch({ control: form.control, name: "permissions" }) ?? [];
  const copyFromRoleId = useWatch({ control: form.control, name: "copyFromRoleId" }) ?? EMPTY_SOURCE;

  if (loadingPerms || loadingRoles || !groups) return <RoleEditorSkeleton />;

  const copyableRoles = (roles ?? []).filter((r) => !r.isFixed);
  const isEn = i18n.language === "en";

  const handleStartFromChange = (value: string) => {
    if (value === EMPTY_SOURCE) {
      form.setValue("copyFromRoleId", undefined);
      form.setValue("permissions", []);
      return;
    }
    const source = copyableRoles.find((r) => r.id === value);
    form.setValue("copyFromRoleId", value);
    form.setValue("permissions", source ? [...source.permissions] : []);
  };

  return (
    <form className="space-y-6" onSubmit={form.handleSubmit((values) => createRole.mutate(values))}>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("roles.newRole")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="start-from">{t("roles.startFrom")}</Label>
            <Select value={copyFromRoleId} onValueChange={handleStartFromChange}>
              <SelectTrigger id="start-from">
                <SelectValue placeholder={t("placeholders.select", { field: t("roles.startFrom") })} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={EMPTY_SOURCE}>{t("roles.startEmpty")}</SelectItem>
                {copyableRoles.map((role) => (
                  <SelectItem key={role.id} value={role.id}>
                    {t("roles.copyFrom", { name: isEn ? role.nameEn : role.nameAr })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="role-name-ar">{t("roles.fields.nameAr")}</Label>
            <Input
              id="role-name-ar"
              placeholder={t("placeholders.enter", { field: t("roles.fields.nameAr") })}
              {...form.register("nameAr")}
            />
            {(form.formState.errors.nameAr?.message || fieldErrors?.nameAr?.[0]) && (
              <p className="text-xs text-destructive">{form.formState.errors.nameAr?.message ?? fieldErrors?.nameAr?.[0]}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="role-name-en">{t("roles.fields.nameEn")}</Label>
            <Input
              id="role-name-en"
              className="ltr"
              placeholder={t("placeholders.enter", { field: t("roles.fields.nameEn") })}
              {...form.register("nameEn")}
            />
            {(form.formState.errors.nameEn?.message || fieldErrors?.nameEn?.[0]) && (
              <p className="text-xs text-destructive">{form.formState.errors.nameEn?.message ?? fieldErrors?.nameEn?.[0]}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="role-desc-ar">{t("roles.fields.descriptionAr")}</Label>
            <Textarea
              id="role-desc-ar"
              rows={2}
              placeholder={t("placeholders.enter", { field: t("roles.fields.descriptionAr") })}
              {...form.register("descriptionAr")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="role-desc-en">{t("roles.fields.descriptionEn")}</Label>
            <Textarea
              id="role-desc-en"
              className="ltr"
              rows={2}
              placeholder={t("placeholders.enter", { field: t("roles.fields.descriptionEn") })}
              {...form.register("descriptionEn")}
            />
          </div>
        </CardContent>
      </Card>

      <PermissionMatrix groups={groups} selected={permissions} onChange={(next) => form.setValue("permissions", next)} />

      <div className="flex justify-end">
        <Button type="submit" disabled={createRole.isPending}>
          <Plus className="size-4" aria-hidden />
          {createRole.isPending ? t("roles.actions.creating") : t("roles.actions.create")}
        </Button>
      </div>
    </form>
  );
}
