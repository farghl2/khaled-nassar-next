"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, Save, ShieldAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { StaffMemberDto } from "@/shared/contracts/staff.contract";
import { getChangedFields, hasChanges } from "@/shared/utils/dirty";
import { useStaffMember, useStaffRoles, useUpdateStaffMember } from "../hooks/use-staff";
import { StaffDetailActions } from "./staff-detail-actions";
import { StaffHistoryTabs } from "./staff-history-tabs";
import { StaffStatusBadge } from "./staff-status-badge";

export function StaffDetailView({ staffId, actorIsOwner }: { staffId: string; actorIsOwner: boolean }) {
  const { data: member, isPending } = useStaffMember(staffId);

  if (isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  if (!member) return null;

  return (
    <div className="space-y-6">
      <StatusBanner member={member} />
      <StaffEditForm key={member.id + member.name + member.role.id + (member.accessEndsAt ?? "")} member={member} />
      {!member.isOwner ? <StaffDetailActions member={member} actorIsOwner={actorIsOwner} /> : null}
      <StaffHistoryTabs staffId={member.id} />
    </div>
  );
}

function StatusBanner({ member }: { member: StaffMemberDto }) {
  const { t } = useTranslation();
  if (member.isOwner) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-border bg-muted px-4 py-3 text-sm text-muted-foreground">
        <ShieldAlert className="size-4 shrink-0 text-primary" aria-hidden />
        <span>{t("team.detail.ownerProtected")}</span>
      </div>
    );
  }
  const bannerKey = member.removedAt
    ? "team.detail.removedBanner"
    : member.status === "suspended"
      ? "team.detail.suspendedBanner"
      : member.status === "expired"
        ? "team.detail.expiredBanner"
        : null;
  if (!bannerKey) return null;
  return (
    <div role="status" className="flex items-center gap-2 rounded-xl bg-warning-soft px-4 py-3 text-sm font-medium text-warning">
      <AlertTriangle className="size-4 shrink-0" aria-hidden />
      <span>{t(bannerKey)}</span>
    </div>
  );
}

function StaffEditForm({ member }: { member: StaffMemberDto }) {
  const { t, i18n } = useTranslation();
  const { data: roles } = useStaffRoles();
  const update = useUpdateStaffMember(member.id);

  const initialDate = member.accessEndsAt ? member.accessEndsAt.slice(0, 10) : "";
  const [name, setName] = useState(member.name);
  const [roleId, setRoleId] = useState(member.role.id);
  const [accessEndsAt, setAccessEndsAt] = useState(initialDate);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const initial = { name: member.name, roleId: member.role.id, accessEndsAt: initialDate };
    const current = { name: name.trim(), roleId, accessEndsAt };
    if (!hasChanges(initial, current)) {
      toast.info(t("team.detail.noChanges"));
      return;
    }
    const diff = getChangedFields(initial, current);
    await update.mutateAsync({
      ...(diff.name !== undefined ? { name: diff.name } : {}),
      ...(diff.roleId !== undefined ? { roleId: diff.roleId } : {}),
      ...(diff.accessEndsAt !== undefined
        ? { accessEndsAt: diff.accessEndsAt ? new Date(`${diff.accessEndsAt}T23:59:59Z`).toISOString() : null }
        : {}),
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle className="font-display text-lg">{member.name}</CardTitle>
          <p className="font-mono text-xs text-muted-foreground" dir="ltr">
            {member.email}
          </p>
        </div>
        <StaffStatusBadge status={member.status} removedAt={member.removedAt} />
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="edit-staff-name">{t("team.create.name")}</Label>
              <Input
                id="edit-staff-name"
                value={name}
                disabled={member.isOwner || Boolean(member.removedAt)}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-staff-role">{t("team.create.role")}</Label>
              <Select value={roleId} disabled={member.isOwner || Boolean(member.removedAt)} onValueChange={setRoleId}>
                <SelectTrigger id="edit-staff-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {member.isOwner ? (
                    <SelectItem value={member.role.id}>
                      {i18n.language === "en" ? member.role.nameEn : member.role.nameAr}
                    </SelectItem>
                  ) : (
                    roles?.map((role) => (
                      <SelectItem key={role.id} value={role.id}>
                        {i18n.language === "en" ? role.nameEn : role.nameAr}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-staff-end">{t("team.create.accessEndsAt")}</Label>
              <Input
                id="edit-staff-end"
                type="date"
                dir="ltr"
                disabled={member.isOwner || Boolean(member.removedAt)}
                value={accessEndsAt}
                onChange={(e) => setAccessEndsAt(e.target.value)}
              />
            </div>
          </div>

          {!member.isOwner && !member.removedAt ? (
            <Button type="submit" size="sm" disabled={update.isPending || !name.trim()}>
              <Save className="size-4" aria-hidden />
              {update.isPending ? t("team.detail.saving") : t("team.detail.saveChanges")}
            </Button>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}
