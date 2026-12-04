"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { activeNavItem, filterNavByPermissions, useCurrentActor } from "@/features/current-actor";
import { queryKeys } from "@/shared/api/query-keys";
import type { CurrentActorDto } from "@/shared/contracts/auth.contract";
import { BottomBar } from "./bottom-bar";
import { Brand } from "./brand";
import { NavigationList } from "./navigation-list";
import { UserMenu } from "./user-menu";

/**
 * The dashboard frame from the prototype: a sidebar on desktop, a top bar, and a bottom bar with
 * "More" on phones. Links are filtered by the signed-in staff member's permissions (A-USER-05).
 */
export function DashboardShell({ actor: serverActor, children }: { actor: CurrentActorDto; children: ReactNode }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  // The server already checked the session: start with that answer so no page waits for it,
  // and nothing ever shows "no access" while the staff member is still loading.
  useState(() => queryClient.setQueryData(queryKeys.auth.me(), serverActor));
  const actor = useCurrentActor().data ?? serverActor;

  const items = filterNavByPermissions(actor);
  const active = activeNavItem(usePathname() ?? "/dashboard", items);

  return (
    <div
      // Phones: action bars (Save, Publish) sit just above the bottom navigation, never under it.
      className="min-h-dvh bg-background [--dashboard-bottom-bar:calc(3.5rem+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[248px_minmax(0,1fr)] lg:[--dashboard-bottom-bar:0px]"
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2">
        {t("dashboard.shell.skipToContent")}
      </a>

      <aside className="hidden border-e border-border bg-card px-3 py-4 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto">
        <Brand />
        <nav aria-label={t("dashboard.shell.navigation")} className="mt-2">
          <NavigationList items={items} activeKey={active?.key} />
        </nav>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
          <div className="flex min-h-15 items-center gap-2 px-4 lg:px-7">
            <div className="lg:hidden">
              <Brand />
            </div>
            <p className="ms-1 hidden min-w-0 truncate font-display text-lg font-bold lg:block">
              {active ? t(active.labelKey) : t("dashboard.title")}
            </p>
            <div className="ms-auto">
              <UserMenu actor={actor} />
            </div>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 px-4 pt-5 pb-28 outline-none has-[[data-action-bar]]:pb-48 lg:px-7 lg:pt-6 lg:pb-10 lg:has-[[data-action-bar]]:pb-10">
          {children}
        </main>
      </div>

      <BottomBar items={items} activeKey={active?.key} />
    </div>
  );
}
