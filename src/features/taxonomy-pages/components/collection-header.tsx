import type { LucideIcon } from "lucide-react";

interface CollectionHeaderProps {
  label: string;
  icon: LucideIcon;
  title: string;
  description?: string | null;
}

/** The top of a section, tag or opinion page: small label, h1, optional description. */
export function CollectionHeader({ label, icon: Icon, title, description }: CollectionHeaderProps) {
  return (
    <header className="flex flex-col gap-2">
      <span className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-primary">
        <Icon className="size-4" aria-hidden />
        {label}
      </span>
      <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">{title}</h1>
      {description ? <p className="max-w-2xl text-lg text-muted-foreground">{description}</p> : null}
    </header>
  );
}
