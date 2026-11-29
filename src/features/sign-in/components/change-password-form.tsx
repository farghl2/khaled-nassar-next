"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";
import { reportError } from "@/shared/lib/report-error";
import { routeForStep } from "../lib/sign-in-navigation";
import { signInService } from "../services/sign-in.service";
import { AuthCard } from "./auth-card";

export function ChangePasswordForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams?.get("next") ?? null;

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: signInService.changePassword,
    onSuccess: (nextStep) => {
      router.push(routeForStep(nextStep, nextParam));
    },
    onError: (error) => {
      if (isAxiosError<ApiErrorBody>(error)) {
        const body = error.response?.data?.error;
        const serverFieldMsg = body?.fieldErrors?.newPassword?.[0] ?? body?.message;
        if (body?.code === "WEAK_PASSWORD" && serverFieldMsg) {
          setFieldError(serverFieldMsg);
          reportError(error, { source: "ChangePasswordForm", message: serverFieldMsg, silentToast: true });
          return;
        }
        if (error.response?.status === 401) {
          router.push("/dashboard/sign-in");
          return;
        }
      }
      setFieldError(t("errors.generic"));
      reportError(error, { source: "ChangePasswordForm" });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldError(null);

    if (newPassword.length < 10) {
      setFieldError(t("auth.changePassword.minLength"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setFieldError(t("auth.changePassword.mismatch"));
      return;
    }

    mutation.mutate({ newPassword });
  }

  return (
    <AuthCard title={t("auth.changePassword.title")} subtitle={t("auth.changePassword.subtitle")} step={2}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-2">
          <Label htmlFor="new-password">{t("auth.changePassword.newPassword")}</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              id="new-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="h-11 rounded-xl ps-10 pe-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? t("auth.signIn.hidePassword") : t("auth.signIn.showPassword")}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="confirm-password">{t("auth.changePassword.confirmPassword")}</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-11 rounded-xl ps-10"
            />
          </div>
        </div>

        {fieldError ? (
          <p role="alert" className="rounded-xl bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive">
            {fieldError}
          </p>
        ) : null}

        <Button type="submit" disabled={mutation.isPending || !newPassword || !confirmPassword} className="mt-2 h-11 w-full rounded-xl text-sm font-semibold">
          {mutation.isPending ? t("auth.changePassword.submitting") : t("auth.changePassword.submit")}
        </Button>
      </form>
    </AuthCard>
  );
}
