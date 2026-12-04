"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";

/** The site mark and "Dashboard", as at the top of the prototype's sidebar. */
export function Brand() {
  const { t } = useTranslation();
  return (
    <Link href="/dashboard" className="flex min-h-11 items-center gap-2.5 rounded-lg px-2">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary font-display text-sm font-bold text-primary-foreground" aria-hidden>
        {t("dashboard.shell.brandMark")}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-display font-bold leading-tight">{t("dashboard.title")}</span>
        <span className="block truncate text-xs text-muted-foreground">{t("site.shortName")}</span>
      </span>
    </Link>
  );
}
