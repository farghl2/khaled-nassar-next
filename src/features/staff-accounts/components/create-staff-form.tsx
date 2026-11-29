"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { isAxiosError } from "axios";
import { UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";
import { useCreateStaffMember, useStaffRoles } from "../hooks/use-staff";
import { PasswordFieldWithGenerator } from "./password-field-with-generator";

export function CreateStaffForm() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { data: roles, isPending: rolesLoading } = useStaffRoles();
  const createMutation = useCreateStaffMember();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [roleId, setRoleId] = useState("");
  const [password, setPassword] = useState("");
  const [accessEndsAt, setAccessEndsAt] = useState("");
  const [mustChangePassword, setMustChangePassword] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});

    try {
      const created = await createMutation.mutateAsync({
        name: name.trim(),
        email: email.trim(),
        password,
        roleId,
        accessEndsAt: accessEndsAt ? new Date(`${accessEndsAt}T23:59:59Z`).toISOString() : null,
        mustChangePassword,
      });
      router.push(`/dashboard/team/${created.id}`);
    } catch (error) {
      if (isAxiosError<ApiErrorBody>(error)) {
        const code = error.response?.data?.error?.code;
        if (code === "EMAIL_TAKEN") setFieldErrors({ email: t("team.create.emailTaken") });
        else if (code === "WEAK_PASSWORD") setFieldErrors({ password: t("team.create.weakPassword") });
      }
    }
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="staff-name">{t("team.create.name")}</Label>
              <Input
                id="staff-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("placeholders.enter", { field: t("team.create.name") })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="staff-email">{t("team.create.email")}</Label>
              <Input
                id="staff-email"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("placeholders.enter", { field: t("team.create.email") })}
                aria-invalid={Boolean(fieldErrors.email)}
                required
              />
              {fieldErrors.email ? <p className="text-xs text-destructive">{fieldErrors.email}</p> : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="staff-role">{t("team.create.role")}</Label>
              {rolesLoading ? (
                <Skeleton className="h-9 w-full" />
              ) : (
                <Select value={roleId} onValueChange={setRoleId}>
                  <SelectTrigger id="staff-role">
                    <SelectValue placeholder={t("placeholders.select", { field: t("team.create.role") })} />
                  </SelectTrigger>
                  <SelectContent>
                    {roles?.map((role) => (
                      <SelectItem key={role.id} value={role.id}>
                        {i18n.language === "en" ? role.nameEn : role.nameAr}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="staff-end-date">{t("team.create.accessEndsAt")}</Label>
              <Input
                id="staff-end-date"
                type="date"
                dir="ltr"
                value={accessEndsAt}
                onChange={(e) => setAccessEndsAt(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">{t("team.create.accessEndsAtHint")}</p>
            </div>
          </div>

          <PasswordFieldWithGenerator
            id="staff-password"
            label={t("team.create.password")}
            value={password}
            email={email}
            error={fieldErrors.password}
            onChange={setPassword}
          />

          <div className="flex items-center gap-2">
            <Checkbox
              id="staff-must-change"
              checked={mustChangePassword}
              onCheckedChange={(checked) => setMustChangePassword(checked === true)}
            />
            <Label htmlFor="staff-must-change" className="cursor-pointer font-normal">
              {t("team.create.mustChangePassword")}
            </Label>
          </div>

          <Button type="submit" disabled={createMutation.isPending || !name.trim() || !email.trim() || !roleId || !password}>
            <UserPlus className="size-4" aria-hidden />
            {createMutation.isPending ? t("team.create.submitting") : t("team.create.submit")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
