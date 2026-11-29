"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { KeyRound, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";
import { reportError } from "@/shared/lib/report-error";
import { routeForStep } from "../lib/sign-in-navigation";
import { signInService } from "../services/sign-in.service";
import { AuthCard } from "./auth-card";

export function TwoFactorVerifyForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams?.get("next") ?? null;

  const [useBackup, setUseBackup] = useState(false);
  const [code, setCode] = useState("");
  const [backupCode, setBackupCode] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: signInService.verifyTwoFactor,
    onSuccess: (nextStep) => {
      router.push(routeForStep(nextStep, nextParam));
    },
    onError: (error) => {
      if (isAxiosError<ApiErrorBody>(error)) {
        const errCode = error.response?.data?.error?.code;
        if (errCode === "INVALID_TWO_FACTOR_CODE") {
          const msg = t("auth.twoFactorVerify.invalidCode");
          setErrorMessage(msg);
          reportError(error, { source: "TwoFactorVerifyForm", message: msg, silentToast: true });
          return;
        }
        if (error.response?.status === 401) {
          const msg = t("auth.twoFactorVerify.sessionExpired");
          reportError(error, { source: "TwoFactorVerifyForm", message: msg });
          router.push("/dashboard/sign-in");
          return;
        }
      }
      setErrorMessage(t("errors.generic"));
      reportError(error, { source: "TwoFactorVerifyForm" });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    if (useBackup) {
      mutation.mutate({ backupCode: backupCode.trim() });
    } else {
      mutation.mutate({ code: code.trim() });
    }
  }

  const canSubmit = useBackup ? backupCode.trim().length >= 8 : code.trim().length === 6;

  return (
    <AuthCard
      title={t("auth.twoFactorVerify.title")}
      subtitle={useBackup ? t("auth.twoFactorVerify.backupSubtitle") : t("auth.twoFactorVerify.subtitle")}
      step={3}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {errorMessage ? (
          <div role="alert" className="rounded-xl bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive">
            {errorMessage}
          </div>
        ) : null}

        {useBackup ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="two-factor-backup">{t("auth.twoFactorVerify.backupCode")}</Label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="two-factor-backup"
                type="text"
                autoComplete="one-time-code"
                dir="ltr"
                required
                value={backupCode}
                onChange={(e) => setBackupCode(e.target.value)}
                placeholder="ABCD-1234"
                className="h-11 rounded-xl ps-10 font-mono"
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Label htmlFor="two-factor-code">{t("auth.twoFactorVerify.code")}</Label>
            <div className="relative">
              <ShieldCheck className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="two-factor-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                dir="ltr"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className="h-11 rounded-xl ps-10 font-mono tracking-widest"
              />
            </div>
          </div>
        )}

        <Button type="submit" disabled={mutation.isPending || !canSubmit} className="mt-2 h-11 w-full rounded-xl text-sm font-semibold">
          {mutation.isPending ? t("auth.twoFactorVerify.submitting") : t("auth.twoFactorVerify.submit")}
        </Button>

        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setErrorMessage(null);
            setUseBackup((prev) => !prev);
          }}
          className="w-full text-sm text-muted-foreground"
        >
          {useBackup ? t("auth.twoFactorVerify.useAuthenticator") : t("auth.twoFactorVerify.useBackupCode")}
        </Button>
      </form>
    </AuthCard>
  );
}
