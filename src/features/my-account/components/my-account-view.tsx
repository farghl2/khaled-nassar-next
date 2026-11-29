"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Check, Copy, Download, Globe, KeyRound, Laptop, LogOut, ShieldCheck, Smartphone, User } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";
import { reportError } from "@/shared/lib/report-error";
import {
  useMyProfile,
  useMySessions,
  useRevokeOtherSessions,
  useRevokeSession,
  useUpdateDashboardLanguage,
} from "../hooks/use-my-account";
import { myAccountService } from "../services/my-account.service";

function isMobileDevice(device: string): boolean {
  return /iphone|android|mobile|ipad/i.test(device);
}

export function MyAccountView() {
  const { t, i18n } = useTranslation();
  const { data: actor, isPending: profileLoading } = useMyProfile();
  const { data: sessions, isPending: sessionsLoading } = useMySessions();
  const updateLanguage = useUpdateDashboardLanguage();
  const revokeSession = useRevokeSession();
  const revokeOthers = useRevokeOtherSessions();

  const [totpCode, setTotpCode] = useState("");
  const [newCodes, setNewCodes] = useState<string[] | null>(null);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);

  const regenMutation = useMutation({
    mutationFn: myAccountService.regenerateBackupCodes,
    onSuccess: (codes) => {
      setNewCodes(codes);
      setTotpCode("");
      setCodeError(null);
      toast.success(t("account.security.regenerated"));
    },
    onError: (error) => {
      if (isAxiosError<ApiErrorBody>(error) && error.response?.data?.error?.code === "INVALID_TWO_FACTOR_CODE") {
        const msg = t("account.security.invalidCode");
        setCodeError(msg);
        reportError(error, { source: "MyAccountView", message: msg, silentToast: true });
        return;
      }
      reportError(error, { source: "MyAccountView" });
    },
  });

  function handleRegenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCodeError(null);
    regenMutation.mutate(totpCode.trim());
  }

  async function handleCopyCodes() {
    if (!newCodes) return;
    await navigator.clipboard.writeText(newCodes.join("\n"));
    setCopiedCodes(true);
    setTimeout(() => setCopiedCodes(false), 2000);
  }

  function handleDownloadCodes() {
    if (!newCodes) return;
    const blob = new Blob([newCodes.join("\n") + "\n"], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "khaled-nassar-backup-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  const currentLang = actor?.dashboardLanguage ?? (i18n.language === "en" ? "en" : "ar");
  const hasOtherSessions = (sessions?.filter((s) => !s.current).length ?? 0) > 0;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-display text-lg">
            <User className="size-5 text-primary" aria-hidden />
            {t("account.profile.title")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {profileLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-52" />
              <Skeleton className="h-5 w-28" />
            </div>
          ) : actor ? (
            <>
              <div className="flex items-center justify-between border-b border-border/60 pb-2">
                <span className="text-muted-foreground">{t("account.profile.name")}</span>
                <span className="font-medium text-foreground">{actor.name}</span>
              </div>
              <div className="flex items-center justify-between border-b border-border/60 pb-2">
                <span className="text-muted-foreground">{t("account.profile.email")}</span>
                <span className="font-mono text-xs text-foreground" dir="ltr">
                  {actor.email}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{t("account.profile.role")}</span>
                <Badge variant="secondary">{currentLang === "en" ? actor.role.nameEn : actor.role.nameAr}</Badge>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      {/* Dashboard language */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-display text-lg">
            <Globe className="size-5 text-primary" aria-hidden />
            {t("account.language.title")}
          </CardTitle>
          <CardDescription>{t("account.language.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3">
            {(["ar", "en"] as const).map((lang) => (
              <Button
                key={lang}
                type="button"
                variant={currentLang === lang ? "default" : "outline"}
                disabled={updateLanguage.isPending}
                onClick={() => {
                  if (currentLang !== lang) updateLanguage.mutate(lang);
                }}
                className="flex-1 rounded-xl"
              >
                {t(`account.language.${lang}`)}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Connected devices / sessions */}
      <Card className="md:col-span-2">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 font-display text-lg">
              <Laptop className="size-5 text-primary" aria-hidden />
              {t("account.sessions.title")}
            </CardTitle>
            <CardDescription>{t("account.sessions.description")}</CardDescription>
          </div>
          {hasOtherSessions ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={revokeOthers.isPending}
              onClick={() => revokeOthers.mutate()}
            >
              <LogOut className="size-4" aria-hidden />
              {t("account.sessions.signOutOthers")}
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          {sessionsLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-14 w-full rounded-xl" />
              <Skeleton className="h-14 w-full rounded-xl" />
            </div>
          ) : sessions && sessions.length > 0 ? (
            <ul className="divide-y divide-border rounded-xl border border-border">
              {sessions.map((session) => {
                const deviceLabel = session.device ?? "—";
                const Icon = isMobileDevice(deviceLabel) ? Smartphone : Laptop;
                const formattedDate = new Date(session.lastSeenAt).toLocaleString(currentLang === "ar" ? "ar-KW" : "en-US", {
                  dateStyle: "medium",
                  timeStyle: "short",
                });
                return (
                  <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-foreground">{deviceLabel}</span>
                          {session.country ? <Badge variant="outline">{session.country}</Badge> : null}
                          {session.current ? <Badge variant="secondary">{t("account.sessions.thisDevice")}</Badge> : null}
                        </div>
                        <p className="text-xs text-muted-foreground">{t("account.sessions.lastSeen", { date: formattedDate })}</p>
                      </div>
                    </div>
                    {!session.current ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={revokeSession.isPending}
                        onClick={() => revokeSession.mutate(session.id)}
                      >
                        {t("account.sessions.signOutDevice")}
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t("account.sessions.empty")}</p>
          )}
        </CardContent>
      </Card>

      {/* Security & Backup codes */}
      <Card className="md:col-span-2">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 font-display text-lg">
              <ShieldCheck className="size-5 text-primary" aria-hidden />
              {t("account.security.regenerateTitle")}
            </CardTitle>
            <CardDescription>{t("account.security.regenerateDescription")}</CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/sign-in/password">
              <KeyRound className="size-4" aria-hidden />
              {t("account.security.changePassword")}
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleRegenerate} className="flex flex-wrap items-end gap-3" noValidate>
            <div className="flex w-full max-w-xs flex-col gap-2">
              <Label htmlFor="regen-totp-code">{t("account.security.codeLabel")}</Label>
              <Input
                id="regen-totp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                dir="ltr"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className="font-mono tracking-widest"
              />
            </div>
            <Button type="submit" disabled={regenMutation.isPending || totpCode.trim().length !== 6}>
              {t("account.security.regenerateSubmit")}
            </Button>
          </form>

          {codeError ? (
            <p role="alert" className="rounded-xl bg-destructive-soft px-4 py-2.5 text-sm font-medium text-destructive">
              {codeError}
            </p>
          ) : null}

          {newCodes ? (
            <div className="space-y-3 rounded-xl border border-border bg-secondary p-4">
              <div className="grid grid-cols-2 gap-2 font-mono text-sm sm:grid-cols-5" dir="ltr">
                {newCodes.map((code) => (
                  <span key={code} className="rounded-lg bg-card px-2 py-1.5 text-center text-foreground">
                    {code}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={handleCopyCodes}>
                  {copiedCodes ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                  {copiedCodes ? t("auth.twoFactorSetup.backupCopied") : t("auth.twoFactorSetup.copyBackupCodes")}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={handleDownloadCodes}>
                  <Download className="size-4" aria-hidden />
                  {t("auth.twoFactorSetup.downloadBackupCodes")}
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
