"use client";

import Link from "next/link";
import { LogOut, UserCog } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSignOut } from "@/features/current-actor";
import type { CurrentActorDto } from "@/shared/contracts/auth.contract";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");
}

/** Name, role, My account and Sign out, at the end of the top bar. */
export function UserMenu({ actor }: { actor: CurrentActorDto }) {
  const { t, i18n } = useTranslation();
  const signOut = useSignOut();
  const roleName = i18n.language === "en" ? actor.role.nameEn : actor.role.nameAr;

  return (
    <DropdownMenu dir={i18n.dir()}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-11 gap-2 px-2" aria-label={t("dashboard.shell.openUserMenu")}>
          <Avatar className="size-8">
            <AvatarFallback className="bg-primary-soft text-xs font-bold text-primary">{initials(actor.name)}</AvatarFallback>
          </Avatar>
          <span className="hidden min-w-0 text-start sm:block">
            <span className="block max-w-40 truncate text-sm font-semibold leading-tight">{actor.name}</span>
            <span className="block max-w-40 truncate text-xs text-muted-foreground">{roleName}</span>
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate font-semibold">{actor.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{actor.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="min-h-11">
          <Link href="/dashboard/account">
            <UserCog className="size-4" aria-hidden />
            {t("dashboard.nav.account")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-11 text-destructive focus:text-destructive" disabled={signOut.isPending} onSelect={() => signOut.mutate()}>
          <LogOut className="size-4" aria-hidden />
          {t("dashboard.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
