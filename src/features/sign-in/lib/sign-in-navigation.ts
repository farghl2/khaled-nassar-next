import type { SignInStepDto } from "@/shared/contracts/auth.contract";

/** Ensures post-sign-in redirects stay inside /dashboard (prevents open redirects). */
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/dashboard") || raw.startsWith("//") || raw.startsWith("/dashboard/sign-in")) {
    return "/dashboard";
  }
  return raw;
}

/** Maps the server's `next` step to its dashboard route, preserving a safe `next` return path. */
export function routeForStep(step: SignInStepDto, nextRaw?: string | null): string {
  const next = safeNextPath(nextRaw);
  const query = next !== "/dashboard" ? `?next=${encodeURIComponent(next)}` : "";

  switch (step) {
    case "change_password":
      return `/dashboard/sign-in/password${query}`;
    case "setup_two_factor":
      return `/dashboard/sign-in/two-factor-setup${query}`;
    case "verify_two_factor":
      return `/dashboard/sign-in/two-factor${query}`;
    case "done":
      return next;
  }
}
