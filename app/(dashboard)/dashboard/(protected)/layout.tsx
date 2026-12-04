import { Suspense, type ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { DashboardShell } from "@/app/layouts/dashboard-shell";
import { useCases } from "@/server/composition/composition-root";
import type { CurrentActorDto } from "@/shared/contracts/auth.contract";
import { Skeleton } from "@/shared/components/ui/skeleton";

const SESSION_COOKIE = "kn_session";

/** Checks the session on the server and opens the dashboard frame with the staff member already known. */
async function ProtectedShell({ children }: { children: ReactNode }) {
  await connection();
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) redirect("/dashboard/sign-in");

  let actor: CurrentActorDto;
  try {
    const result = await useCases.getCurrentActor().execute(token);
    actor = {
      id: result.actor.id,
      name: result.actor.name,
      email: result.actor.email,
      role: { key: result.actor.roleKey, nameAr: result.actor.roleName.ar, nameEn: result.actor.roleName.en },
      isOwner: result.actor.isOwner,
      permissions: [...result.actor.permissions],
      dashboardLanguage: result.actor.dashboardLanguage,
    };
  } catch {
    redirect("/dashboard/sign-in");
  }

  return <DashboardShell actor={actor}>{children}</DashboardShell>;
}

/** Server-side session guard and frame for all protected dashboard routes. */
export default function ProtectedDashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
          <div className="hidden border-e border-border bg-card lg:block" />
          <div className="flex flex-col gap-6 px-4 pt-20 lg:px-7">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-40 w-full" />
          </div>
        </div>
      }
    >
      <ProtectedShell>{children}</ProtectedShell>
    </Suspense>
  );
}
