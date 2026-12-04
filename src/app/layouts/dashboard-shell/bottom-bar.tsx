"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { DashboardNavItem } from "@/features/current-actor";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/shared/components/ui/drawer";
import { cn } from "@/shared/utils/cn";
import { NavigationList } from "./navigation-list";

const itemClass = "flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[0.7rem] font-semibold text-muted-foreground";

/** Phones only: up to four main pages and "More", which opens every page in a bottom sheet. */
export function BottomBar({ items, activeKey }: { items: DashboardNavItem[]; activeKey?: string }) {
  const { t } = useTranslation();
  const [moreOpen, setMoreOpen] = useState(false);
  const barItems = items.filter((item) => item.inBottomBar).slice(0, 4);

  return (
    <>
      <nav
        aria-label={t("dashboard.shell.navigation")}
        className="fixed inset-x-0 bottom-0 z-40 grid border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
        style={{ gridTemplateColumns: `repeat(${barItems.length + 1}, minmax(0, 1fr))` }}
      >
        {barItems.map((item) => {
          const Icon = item.icon;
          const active = item.key === activeKey;
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(itemClass, active && "text-primary", item.highlighted && !active && "text-accent-strong")}
            >
              <Icon className="size-5" aria-hidden />
              <span className="max-w-full truncate">{t(item.labelKey)}</span>
            </Link>
          );
        })}
        <button type="button" className={itemClass} onClick={() => setMoreOpen(true)} aria-haspopup="dialog">
          <Menu className="size-5" aria-hidden />
          <span>{t("dashboard.shell.more")}</span>
        </button>
      </nav>

      <Drawer open={moreOpen} onOpenChange={setMoreOpen}>
        <DrawerContent>
          <DrawerHeader className="text-start">
            <DrawerTitle>{t("dashboard.shell.more")}</DrawerTitle>
            <DrawerDescription className="sr-only">{t("dashboard.shell.navigation")}</DrawerDescription>
          </DrawerHeader>
          <div className="max-h-[70dvh] overflow-y-auto px-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <NavigationList items={items} activeKey={activeKey} onNavigate={() => setMoreOpen(false)} />
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
