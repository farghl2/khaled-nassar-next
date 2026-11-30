import { Suspense, type ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { useCases } from "@/server/composition/composition-root";
import { Skeleton } from "@/shared/components/ui/skeleton";

const SESSION_COOKIE = "kn_session";

async function ProtectedSessionCheck({ children }: { children: ReactNode }) {
  await connection();
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) redirect("/dashboard/sign-in");

  try {
    await useCases.getCurrentActor().execute(token);
  } catch {
    redirect("/dashboard/sign-in");
  }

  return <>{children}</>;
}

/** Server-side session guard for all protected dashboard routes. */
export default function ProtectedDashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-dvh max-w-4xl flex-col gap-6 px-4 py-10">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-32 w-full max-w-md" />
        </main>
      }
    >
      <ProtectedSessionCheck>{children}</ProtectedSessionCheck>
    </Suspense>
  );
}
