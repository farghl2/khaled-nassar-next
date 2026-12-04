import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  /** For pages under a list (new member, file details): a link back up to the list. */
  back?: { href: string; label: string };
  /** Buttons for this page, e.g. "Upload files". On phones they wrap under the title. */
  actions?: ReactNode;
}

/** The title block every dashboard page starts with. Navigation lives in the shell, not here. */
export function PageHeader({ title, description, icon: Icon, back, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-2">
      {back ? (
        <Link
          href={back.href}
          className="inline-flex min-h-11 w-fit items-center gap-1 rounded-md text-sm font-semibold text-muted-foreground hover:text-foreground sm:min-h-8"
        >
          <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2.5 font-display text-2xl font-bold leading-tight">
            {Icon ? <Icon className="size-6 shrink-0 text-primary" aria-hidden /> : null}
            {title}
          </h1>
          {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}
