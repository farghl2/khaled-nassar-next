import { Suspense } from "react";
import { ChangePasswordForm, SignInForm, TwoFactorSetupView, TwoFactorVerifyForm } from "@/features/sign-in";
import { Skeleton } from "@/shared/components/ui/skeleton";

function AuthCardFallback() {
  return (
    <div className="grid min-h-dvh w-full bg-background lg:grid-cols-[1.05fr_1fr]">
      <div className="hidden bg-primary lg:block" />
      <main className="flex min-h-dvh flex-col justify-center px-4 py-10 sm:px-8">
        <Skeleton className="mx-auto h-96 w-full max-w-md rounded-2xl" />
      </main>
    </div>
  );
}

export function DashboardSignInPage() {
  return (
    <Suspense fallback={<AuthCardFallback />}>
      <SignInForm />
    </Suspense>
  );
}

export function DashboardChangePasswordPage() {
  return (
    <Suspense fallback={<AuthCardFallback />}>
      <ChangePasswordForm />
    </Suspense>
  );
}

export function DashboardTwoFactorSetupPage() {
  return (
    <Suspense fallback={<AuthCardFallback />}>
      <TwoFactorSetupView />
    </Suspense>
  );
}

export function DashboardTwoFactorVerifyPage() {
  return (
    <Suspense fallback={<AuthCardFallback />}>
      <TwoFactorVerifyForm />
    </Suspense>
  );
}
