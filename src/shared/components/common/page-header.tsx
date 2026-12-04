"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { usePageTitleStore } from "@/shared/stores/page-title.store";

interface PageHeaderProps {
  /** Shown in the dashboard's top bar (the page's heading), not in the page itself, as in the prototype. */
  title: string;
  /** For pages under a list (new member, file details): a link back up to the list. */
  back?: { href: string; label: string };
  /** Buttons for this page, e.g. "Upload files". They sit at the end of the row; on phones they wrap. */
  actions?: ReactNode;
}

/** Gives the page its title in the top bar, and shows the page's back link and buttons. */
export function PageHeader({ title, back, actions }: PageHeaderProps) {
  const path = usePathname() ?? "";
  const setTitle = usePageTitleStore((state) => state.setTitle);
  useEffect(() => setTitle(path, title), [path, title, setTitle]);

  if (!back && !actions) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {back ? (
        <Link
          href={back.href}
          className="inline-flex min-h-11 w-fit items-center gap-1 rounded-md text-sm font-semibold text-muted-foreground hover:text-foreground sm:min-h-9"
        >
          <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
          {back.label}
        </Link>
      ) : null}
      {actions ? <div className="ms-auto flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
