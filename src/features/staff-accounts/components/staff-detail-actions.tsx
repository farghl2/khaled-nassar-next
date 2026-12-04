"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldOff, Trash2, UserCheck, UserX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import type { StaffMemberDto } from "@/shared/contracts/staff.contract";
import {
  useReactivateStaffMember,
  useRemoveStaffMember,
  useResetStaffPassword,
  useResetStaffTwoFactor,
  useSuspendStaffMember,
} from "../hooks/use-staff";
import { PasswordFieldWithGenerator } from "./password-field-with-generator";

type PendingConfirm = "reset2fa" | "suspend" | "reactivate" | "remove" | null;

export function StaffDetailActions({ member, actorIsOwner }: { member: StaffMemberDto; actorIsOwner: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirming, setConfirming] = useState<PendingConfirm>(null);

  const resetPassword = useResetStaffPassword(member.id);
  const resetTwoFactor = useResetStaffTwoFactor(member.id);
  const suspend = useSuspendStaffMember(member.id);
  const reactivate = useReactivateStaffMember(member.id);
  const remove = useRemoveStaffMember(member.id);

  async function handleResetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newPassword) return;
    await resetPassword.mutateAsync(newPassword);
    setNewPassword("");
  }

  async function handleConfirmAction() {
    const action = confirming;
    if (action === "reset2fa") await resetTwoFactor.mutateAsync();
    else if (action === "suspend") await suspend.mutateAsync();
    else if (action === "reactivate") await reactivate.mutateAsync();
    else if (action === "remove") {
      await remove.mutateAsync();
      router.push("/dashboard/team");
    }
    // The new status shows before the refetch ends, so the next action may already be open: close only this one.
    setConfirming((current) => (current === action ? null : current));
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-lg">{t("team.detail.actionsTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {actorIsOwner ? (
          <form onSubmit={handleResetPassword} className="space-y-3 border-b border-border pb-5">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <KeyRound className="size-4 text-primary" aria-hidden />
                {t("team.detail.resetPasswordTitle")}
              </h3>
              <p className="text-xs text-muted-foreground">{t("team.detail.resetPasswordDesc")}</p>
            </div>
            <PasswordFieldWithGenerator
              id="reset-staff-password"
              label={t("team.create.password")}
              value={newPassword}
              email={member.email}
              onChange={setNewPassword}
            />
            <Button type="submit" size="sm" disabled={resetPassword.isPending || newPassword.length < 10}>
              {t("team.detail.resetPasswordBtn")}
            </Button>
          </form>
        ) : null}

        <div className="space-y-4">
          {member.twoFactorEnabled ? (
            <ActionRow
              title={t("team.detail.resetTwoFactorTitle")}
              description={t("team.detail.resetTwoFactorDesc")}
              buttonLabel={t("team.detail.resetTwoFactorBtn")}
              icon={<ShieldOff className="size-4" aria-hidden />}
              confirming={confirming === "reset2fa"}
              confirmText={t("team.detail.resetTwoFactorConfirm")}
              busy={resetTwoFactor.isPending}
              onRequestConfirm={() => setConfirming("reset2fa")}
              onCancel={() => setConfirming(null)}
              onConfirm={handleConfirmAction}
            />
          ) : null}

          {!member.removedAt && member.status === "active" ? (
            <ActionRow
              title={t("team.detail.suspendTitle")}
              description={t("team.detail.suspendDesc")}
              buttonLabel={t("team.detail.suspendBtn")}
              icon={<UserX className="size-4" aria-hidden />}
              confirming={confirming === "suspend"}
              confirmText={t("team.detail.suspendConfirm")}
              busy={suspend.isPending}
              onRequestConfirm={() => setConfirming("suspend")}
              onCancel={() => setConfirming(null)}
              onConfirm={handleConfirmAction}
            />
          ) : null}

          {!member.removedAt && member.status === "suspended" ? (
            <ActionRow
              title={t("team.detail.reactivateTitle")}
              description={t("team.detail.reactivateDesc")}
              buttonLabel={t("team.detail.reactivateBtn")}
              icon={<UserCheck className="size-4" aria-hidden />}
              confirming={confirming === "reactivate"}
              confirmText={t("team.detail.reactivateConfirm")}
              busy={reactivate.isPending}
              onRequestConfirm={() => setConfirming("reactivate")}
              onCancel={() => setConfirming(null)}
              onConfirm={handleConfirmAction}
            />
          ) : null}

          {!member.removedAt ? (
            <ActionRow
              title={t("team.detail.removeTitle")}
              description={t("team.detail.removeDesc")}
              buttonLabel={t("team.detail.removeBtn")}
              icon={<Trash2 className="size-4" aria-hidden />}
              destructive
              confirming={confirming === "remove"}
              confirmText={t("team.detail.removeConfirm")}
              busy={remove.isPending}
              onRequestConfirm={() => setConfirming("remove")}
              onCancel={() => setConfirming(null)}
              onConfirm={handleConfirmAction}
            />
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

interface ActionRowProps {
  title: string;
  description: string;
  buttonLabel: string;
  icon: React.ReactNode;
  destructive?: boolean;
  confirming: boolean;
  confirmText: string;
  busy: boolean;
  onRequestConfirm: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}

function ActionRow(props: ActionRowProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-2 rounded-xl border border-border p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{props.title}</p>
          <p className="text-xs text-muted-foreground">{props.description}</p>
        </div>
        {!props.confirming ? (
          <Button
            type="button"
            variant={props.destructive ? "destructive" : "outline"}
            size="sm"
            onClick={props.onRequestConfirm}
          >
            {props.icon}
            {props.buttonLabel}
          </Button>
        ) : null}
      </div>

      {props.confirming ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted p-2.5 text-xs">
          <span className="font-medium text-foreground">{props.confirmText}</span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={props.busy} onClick={props.onCancel}>
              {t("team.detail.cancel")}
            </Button>
            <Button
              type="button"
              variant={props.destructive ? "destructive" : "default"}
              size="sm"
              disabled={props.busy}
              onClick={props.onConfirm}
            >
              {t("team.detail.confirm")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
