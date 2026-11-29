"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Check, Copy, Download, KeyRound, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";
import { reportError } from "@/shared/lib/report-error";
import { safeNextPath } from "../lib/sign-in-navigation";
import { signInService, type TwoFactorSetupData } from "../services/sign-in.service";
import { AuthCard } from "./auth-card";

export function TwoFactorSetupView() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams?.get("next"));

  const [setupData, setSetupData] = useState<TwoFactorSetupData | null>(null);
  const [loadingSetup, setLoadingSetup] = useState(true);
  const [code, setCode] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [savedConfirmed, setSavedConfirmed] = useState(false);

  useEffect(() => {
    let active = true;
    signInService
      .startTwoFactorSetup()
      .then((data) => {
        if (active) {
          setSetupData(data);
          setLoadingSetup(false);
        }
      })
      .catch((error) => {
        if (!active) return;
        setLoadingSetup(false);
        if (isAxiosError(error) && error.response?.status === 401) {
          router.push("/dashboard/sign-in");
          return;
        }
        reportError(error, { source: "TwoFactorSetupView" });
      });
    return () => {
      active = false;
    };
  }, [router]);

  const confirmMutation = useMutation({
    mutationFn: signInService.confirmTwoFactorSetup,
    onSuccess: (codes) => {
      setBackupCodes(codes);
    },
    onError: (error) => {
      if (isAxiosError<ApiErrorBody>(error)) {
        const errCode = error.response?.data?.error?.code;
        if (errCode === "INVALID_TWO_FACTOR_CODE") {
          const msg = t("auth.twoFactorSetup.invalidCode");
          setErrorMessage(msg);
          reportError(error, { source: "TwoFactorSetupView", message: msg, silentToast: true });
          return;
        }
        if (error.response?.status === 401) {
          router.push("/dashboard/sign-in");
          return;
        }
      }
      setErrorMessage(t("errors.generic"));
      reportError(error, { source: "TwoFactorSetupView" });
    },
  });

  async function handleCopyKey() {
    if (!setupData) return;
    await navigator.clipboard.writeText(setupData.secret);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  }

  async function handleCopyBackupCodes() {
    if (!backupCodes) return;
    await navigator.clipboard.writeText(backupCodes.join("\n"));
    setCopiedCodes(true);
    setTimeout(() => setCopiedCodes(false), 2000);
  }

  function handleDownloadBackupCodes() {
    if (!backupCodes) return;
    const blob = new Blob([backupCodes.join("\n") + "\n"], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "khaled-nassar-backup-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    confirmMutation.mutate(code.trim());
  }

  if (backupCodes) {
    return (
      <AuthCard title={t("auth.twoFactorSetup.backupTitle")} subtitle={t("auth.twoFactorSetup.backupSubtitle")} step={3}>
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-secondary p-4 font-mono text-sm" dir="ltr">
            {backupCodes.map((item) => (
              <span key={item} className="rounded-lg bg-card px-2.5 py-1.5 text-center text-foreground">
                {item}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleCopyBackupCodes} className="h-10 flex-1 rounded-xl">
              {copiedCodes ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {copiedCodes ? t("auth.twoFactorSetup.backupCopied") : t("auth.twoFactorSetup.copyBackupCodes")}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleDownloadBackupCodes} className="h-10 flex-1 rounded-xl">
              <Download className="size-4" aria-hidden />
              {t("auth.twoFactorSetup.downloadBackupCodes")}
            </Button>
          </div>

          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-background px-3.5 py-3 text-sm">
            <Checkbox checked={savedConfirmed} onCheckedChange={(checked) => setSavedConfirmed(checked === true)} />
            <span>{t("auth.twoFactorSetup.savedCheckbox")}</span>
          </label>

          <Button type="button" disabled={!savedConfirmed} onClick={() => router.push(nextPath)} className="h-11 w-full rounded-xl text-sm font-semibold">
            {t("auth.twoFactorSetup.continue")}
          </Button>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("auth.twoFactorSetup.title")} subtitle={t("auth.twoFactorSetup.subtitle")} step={3}>
      {loadingSetup ? (
        <div className="flex flex-col items-center gap-4">
          <Skeleton className="size-44 rounded-xl" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
          {setupData ? (
            <>
              <div className="flex justify-center rounded-xl border border-border bg-white p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`data:image/svg+xml;utf8,${encodeURIComponent(setupData.qrSvg)}`}
                  alt={t("auth.twoFactorSetup.title")}
                  className="size-44"
                />
              </div>

              <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-secondary p-3">
                <span className="text-xs text-muted-foreground">{t("auth.twoFactorSetup.manualKeyLabel")}</span>
                <div className="flex items-center justify-between gap-2">
                  <code className="break-all font-mono text-xs text-foreground" dir="ltr">
                    {setupData.secret}
                  </code>
                  <Button type="button" variant="ghost" size="sm" onClick={handleCopyKey} aria-label={t("auth.twoFactorSetup.copyKey")}>
                    {copiedKey ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                  </Button>
                </div>
              </div>
            </>
          ) : null}

          {errorMessage ? (
            <div role="alert" className="rounded-xl bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive">
              {errorMessage}
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <Label htmlFor="two-factor-setup-code">{t("auth.twoFactorSetup.code")}</Label>
            <div className="relative">
              <ShieldCheck className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="two-factor-setup-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                dir="ltr"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className="ps-9 font-mono tracking-widest"
              />
            </div>
          </div>

          <Button type="submit" disabled={confirmMutation.isPending || code.trim().length !== 6} className="w-full">
            <KeyRound className="size-4" aria-hidden />
            {confirmMutation.isPending ? t("auth.twoFactorSetup.submitting") : t("auth.twoFactorSetup.submit")}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
