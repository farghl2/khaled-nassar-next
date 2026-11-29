"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import type { TFunction } from "i18next";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";
import { reportError } from "@/shared/lib/report-error";
import { routeForStep } from "../lib/sign-in-navigation";
import { signInService } from "../services/sign-in.service";
import { AuthCard } from "./auth-card";

function resolveSignInError(error: unknown, t: TFunction): string | null {
  if (!isAxiosError<ApiErrorBody>(error)) return null;
  const status = error.response?.status;
  const code = error.response?.data?.error?.code;

  if (code === "INVALID_CREDENTIALS") return t("auth.signIn.invalidCredentials");
  if (code === "ACCOUNT_NOT_ACTIVE") return t("auth.signIn.accountNotActive");
  if (code === "ACCOUNT_LOCKED" || status === 423) {
    const retryAfter = Number(error.response?.headers?.["retry-after"] ?? 900);
    const minutes = Math.max(1, Math.ceil(retryAfter / 60));
    return t("auth.signIn.accountLocked", { minutes });
  }
  if (code === "RATE_LIMITED" || status === 429) return t("auth.signIn.rateLimited");
  return null;
}

export function SignInForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams?.get("next") ?? null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: signInService.signIn,
    onSuccess: (nextStep) => {
      router.push(routeForStep(nextStep, nextParam));
    },
    onError: (error) => {
      const known = resolveSignInError(error, t);
      if (known) {
        setErrorMessage(known);
        reportError(error, { source: "SignInForm", message: known, silentToast: true });
      } else {
        setErrorMessage(t("errors.generic"));
        reportError(error, { source: "SignInForm" });
      }
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    mutation.mutate({ email: email.trim(), password });
  }

  return (
    <AuthCard title={t("auth.signIn.title")} subtitle={t("auth.signIn.subtitle")} step={1}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {errorMessage ? (
          <div role="alert" className="rounded-xl bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive">
            {errorMessage}
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          <Label htmlFor="sign-in-email">{t("auth.signIn.email")}</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              id="sign-in-email"
              type="email"
              autoComplete="username"
              dir="ltr"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("placeholders.enter", { field: t("auth.signIn.email") })}
              className="h-11 rounded-xl ps-10"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="sign-in-password">{t("auth.signIn.password")}</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              id="sign-in-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t("placeholders.enter", { field: t("auth.signIn.password") })}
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

        <Button type="submit" disabled={mutation.isPending || !email.trim() || !password} className="mt-2 h-11 w-full rounded-xl text-sm font-semibold">
          {mutation.isPending ? t("auth.signIn.submitting") : t("auth.signIn.submit")}
        </Button>
      </form>
    </AuthCard>
  );
}
